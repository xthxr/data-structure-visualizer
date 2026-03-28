export type DataStructureType = "stack" | "queue" | "array";

export type StackOperation =
  | { cmd: "push"; value: number; text: string; line: number }
  | { cmd: "pop"; text: string; line: number };

export type QueueOperation =
  | { cmd: "enqueue"; value: number; text: string; line: number }
  | { cmd: "dequeue"; text: string; line: number };

export type ArrayOperation = {
  cmd: "set";
  index: number;
  value: number;
  text: string;
  line: number;
};

export type ParsedOperation = StackOperation | QueueOperation | ArrayOperation;

export interface ParsedBlock {
  type: DataStructureType;
  operations: ParsedOperation[];
}

export interface ParsedDsl {
  blocks: ParsedBlock[];
}

export class DslParseError extends Error {
  constructor(public readonly line: number, message: string) {
    super(`Line ${line}: ${message}`);
    this.name = "DslParseError";
  }
}

export function parseDsl(input: string): ParsedDsl {
  const lines = input.split(/\r?\n/);
  const blocks: ParsedBlock[] = [];

  let currentBlock: ParsedBlock | null = null;

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const raw = lines[i];
    const line = raw.trim();

    if (!line || line.startsWith("//") || line.startsWith("#")) {
      continue;
    }

    if (line.startsWith("@ds")) {
      const headerTokens = line.split(/\s+/);
      if (headerTokens.length !== 2) {
        throw new DslParseError(lineNumber, "Invalid section header. Use: @ds <stack|queue|array>");
      }

      const type = headerTokens[1] as DataStructureType;
      if (type !== "stack" && type !== "queue" && type !== "array") {
        throw new DslParseError(lineNumber, `Unknown data structure type \"${headerTokens[1]}\"`);
      }

      currentBlock = { type, operations: [] };
      blocks.push(currentBlock);
      continue;
    }

    if (!currentBlock) {
      throw new DslParseError(lineNumber, "Operation found before any @ds section");
    }

    const tokens = line.split(/\s+/);
    const cmd = tokens[0]?.toLowerCase();

    if (currentBlock.type === "stack") {
      if (cmd === "push") {
        if (tokens.length !== 2) {
          throw new DslParseError(lineNumber, "Invalid push syntax. Use: push <number>");
        }
        const value = parseNumber(tokens[1], lineNumber, "push value");
        currentBlock.operations.push({ cmd: "push", value, text: line, line: lineNumber });
      } else if (cmd === "pop") {
        if (tokens.length !== 1) {
          throw new DslParseError(lineNumber, "Invalid pop syntax. Use: pop");
        }
        currentBlock.operations.push({ cmd: "pop", text: line, line: lineNumber });
      } else {
        throw new DslParseError(lineNumber, `Unsupported stack command \"${cmd}\"`);
      }
      continue;
    }

    if (currentBlock.type === "queue") {
      if (cmd === "enqueue") {
        if (tokens.length !== 2) {
          throw new DslParseError(lineNumber, "Invalid enqueue syntax. Use: enqueue <number>");
        }
        const value = parseNumber(tokens[1], lineNumber, "enqueue value");
        currentBlock.operations.push({ cmd: "enqueue", value, text: line, line: lineNumber });
      } else if (cmd === "dequeue") {
        if (tokens.length !== 1) {
          throw new DslParseError(lineNumber, "Invalid dequeue syntax. Use: dequeue");
        }
        currentBlock.operations.push({ cmd: "dequeue", text: line, line: lineNumber });
      } else {
        throw new DslParseError(lineNumber, `Unsupported queue command \"${cmd}\"`);
      }
      continue;
    }

    if (cmd === "set") {
      if (tokens.length !== 3) {
        throw new DslParseError(lineNumber, "Invalid set syntax. Use: set <index> <number>");
      }

      const indexNumber = parseNumber(tokens[1], lineNumber, "array index");
      if (!Number.isInteger(indexNumber) || indexNumber < 0) {
        throw new DslParseError(lineNumber, "Array index must be a non-negative integer");
      }

      const value = parseNumber(tokens[2], lineNumber, "set value");
      currentBlock.operations.push({
        cmd: "set",
        index: indexNumber,
        value,
        text: line,
        line: lineNumber,
      });
      continue;
    }

    throw new DslParseError(lineNumber, `Unsupported array command \"${cmd}\"`);
  }

  if (blocks.length === 0) {
    throw new DslParseError(1, "No DSL sections found. Start with: @ds <stack|queue|array>");
  }

  return { blocks };
}

function parseNumber(value: string, line: number, label: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new DslParseError(line, `Invalid number for ${label}: \"${value}\"`);
  }
  return parsed;
}
