import * as fs from "node:fs";
import * as path from "node:path";
import * as vscode from "vscode";
import { VisualizationPayload, buildPayloadFromDocument } from "./snapshots";

export function activate(context: vscode.ExtensionContext): void {
  const provider = new DSOutputViewProvider(context.extensionUri);

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(DSOutputViewProvider.viewId, provider, {
      webviewOptions: {
        retainContextWhenHidden: true,
      },
    })
  );

  const startCommand = vscode.commands.registerCommand("dsVisualizer.start", async () => {
    await provider.reveal();

    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage("Open a file before starting DS Visualizer.");
      provider.pushEmpty("No active editor found.");
      return;
    }

    provider.refreshFromDocument(editor.document, true);
  });

  const refreshCommand = vscode.commands.registerCommand("dsVisualizer.refresh", () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      provider.pushEmpty("No active editor found.");
      return;
    }

    provider.refreshFromDocument(editor.document, true);
  });

  const activeEditorListener = vscode.window.onDidChangeActiveTextEditor((editor) => {
    if (!editor) {
      return;
    }
    provider.refreshFromDocument(editor.document, false);
  });

  const saveListener = vscode.workspace.onDidSaveTextDocument((document) => {
    const activeEditor = vscode.window.activeTextEditor;
    if (!activeEditor || activeEditor.document.uri.toString() !== document.uri.toString()) {
      return;
    }

    provider.refreshFromDocument(document, false);
  });

  const selectionListener = vscode.window.onDidChangeTextEditorSelection((event) => {
    provider.setActiveSourceLine(event.textEditor.document, event.selections[0]?.active.line);
  });

  context.subscriptions.push(startCommand, refreshCommand, activeEditorListener, saveListener, selectionListener);

  if (vscode.window.activeTextEditor) {
    provider.refreshFromDocument(vscode.window.activeTextEditor.document, false);
  }
}

export function deactivate(): void {
  // No-op.
}

class DSOutputViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewId = "dsVisualizer.outputView";

  private view: vscode.WebviewView | undefined;
  private latestPayload: VisualizationPayload | undefined;
  private latestDocumentKey: string | undefined;
  private latestDocumentUri: string | undefined;
  private activeSourceLine: number | undefined;

  constructor(private readonly extensionUri: vscode.Uri) {}

  public async reveal(): Promise<void> {
    await vscode.commands.executeCommand(`${DSOutputViewProvider.viewId}.focus`);
  }

  public resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    this.view.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, "webview")],
    };

    this.view.webview.html = this.getHtmlForWebview(this.view.webview, this.extensionUri);

    this.view.webview.onDidReceiveMessage((message: unknown) => {
      if (!message || typeof message !== "object") {
        return;
      }

      const typed = message as { type?: string; line?: unknown };
      if (typed.type === "ready") {
        this.postPayload();
      }

      if (typed.type === "requestRefresh") {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
          this.pushEmpty("No active editor found.");
          return;
        }

        this.refreshFromDocument(editor.document, true);
      }

      if (typed.type === "revealSource" && typeof typed.line === "number" && Number.isInteger(typed.line) && typed.line > 0) {
        this.revealSourceLine(typed.line);
      }
    });

    this.postPayload();
  }

  public refreshFromDocument(document: vscode.TextDocument, showInformation: boolean): void {
    const documentKey = `${document.uri.toString()}::${document.version}::${document.languageId}`;
    if (!this.latestPayload || this.latestDocumentKey !== documentKey) {
      this.latestPayload = buildPayloadFromDocument(document);
      this.latestDocumentKey = documentKey;
      this.latestDocumentUri = document.uri.toString();
    }
    const activeEditor = vscode.window.activeTextEditor;
    this.activeSourceLine = activeEditor?.document.uri.toString() === document.uri.toString()
      ? activeEditor.selection.active.line + 1
      : undefined;
    this.postPayload();

    if (showInformation) {
      const summary =
        this.latestPayload.structures.length > 0
          ? `Detected ${this.latestPayload.structures.length} structure(s) from ${document.languageId}.`
          : "No supported structures detected in current file.";
      void vscode.window.showInformationMessage(summary);
    }
  }

  public pushEmpty(reason: string): void {
    this.latestDocumentKey = undefined;
    this.latestDocumentUri = undefined;
    this.activeSourceLine = undefined;
    this.latestPayload = {
      mode: "code",
      sourceLanguage: "unknown",
      confidence: "low",
      notes: [reason],
      structures: [],
      generatedAt: new Date().toISOString(),
    };
    this.postPayload();
  }

  public setActiveSourceLine(document: vscode.TextDocument, zeroBasedLine: number | undefined): void {
    if (this.latestDocumentUri !== document.uri.toString()) {
      return;
    }
    this.activeSourceLine = typeof zeroBasedLine === "number" ? zeroBasedLine + 1 : undefined;
    if (this.view) {
      void this.view.webview.postMessage({ type: "highlightSource", line: this.activeSourceLine });
    }
  }

  private revealSourceLine(line: number): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.uri.toString() !== this.latestDocumentUri) {
      return;
    }

    const position = new vscode.Position(Math.min(line - 1, editor.document.lineCount - 1), 0);
    editor.selection = new vscode.Selection(position, position);
    editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    this.setActiveSourceLine(editor.document, position.line);
  }

  private postPayload(): void {
    if (!this.view || !this.latestPayload) {
      return;
    }

    void this.view.webview.postMessage({
      type: "initData",
      payload: { ...this.latestPayload, activeSourceLine: this.activeSourceLine },
    });
  }

  private getHtmlForWebview(webview: vscode.Webview, extensionUri: vscode.Uri): string {
    const htmlDiskPath = vscode.Uri.joinPath(extensionUri, "webview", "index.html");
    const cssUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "webview", "style.css"));
    const jsUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "webview", "script.js"));

    const htmlPath = htmlDiskPath.fsPath;
    const htmlTemplate = fs.readFileSync(path.normalize(htmlPath), "utf8");
    const nonce = getNonce();

    return htmlTemplate
      .replace(/\{\{cspSource\}\}/g, webview.cspSource)
      .replace(/\{\{styleUri\}\}/g, cssUri.toString())
      .replace(/\{\{scriptUri\}\}/g, jsUri.toString())
      .replace(/\{\{nonce\}\}/g, nonce);
  }
}

function getNonce(): string {
  const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";

  for (let i = 0; i < 32; i++) {
    result += charset.charAt(Math.floor(Math.random() * charset.length));
  }

  return result;
}
