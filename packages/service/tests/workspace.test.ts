import { describe, expect, it } from "vitest";
import { URI } from "vscode-uri";
import { ConfigurationShimService } from "../src/shims/configuration";
import { WorkspaceShimService } from "../src/shims/workspace";

describe("workspace shim document changes", () => {
  function createWorkspace(initialText: string) {
    const configuration = new ConfigurationShimService({});
    const workspace = new WorkspaceShimService(
      {
        logMessage: () => {},
      } as any,
      configuration
    );
    const uri = URI.file("/tmp/workspace-shim-test.ts").toString();
    workspace.$openTextDocument({
      textDocument: {
        uri,
        languageId: "typescript",
        version: 1,
        text: initialText,
      },
    });
    return { workspace, uri, configuration };
  }

  it("computes full-text change ranges against the previous document", () => {
    const initialText = "const x = 1;\nconst y = 2;";
    const newText = "const x = 1;\nconst y = 2;\nconst z = 3;";
    const { workspace, uri, configuration } = createWorkspace(initialText);

    let changeEvent: any;
    workspace.onDidChangeTextDocument((event) => {
      changeEvent = event;
    });

    workspace.$changeTextDocument({
      textDocument: { uri, version: 2 },
      contentChanges: [{ text: newText }],
    });

    const doc = workspace.$getOpenedDoc(uri);
    expect(doc?.getText()).toBe(newText);
    expect(doc?.version).toBe(2);
    expect(changeEvent.contentChanges).toHaveLength(1);
    expect(changeEvent.contentChanges[0]).toMatchObject({
      rangeOffset: 0,
      rangeLength: initialText.length,
      text: newText,
    });
    expect(changeEvent.contentChanges[0].range.start).toMatchObject({
      line: 0,
      character: 0,
    });
    expect(changeEvent.contentChanges[0].range.end).toMatchObject({
      line: 1,
      character: 12,
    });

    configuration.dispose();
    workspace.dispose();
  });

  it("applies multiple changes sequentially when computing ranges", () => {
    const { workspace, uri, configuration } = createWorkspace("const a = 1;");

    let changeEvent: any;
    workspace.onDidChangeTextDocument((event) => {
      changeEvent = event;
    });

    workspace.$changeTextDocument({
      textDocument: { uri, version: 2 },
      contentChanges: [
        {
          range: {
            start: { line: 0, character: 6 },
            end: { line: 0, character: 7 },
          },
          text: "b",
        },
        { text: "let b = 2;\nlet c = 3;" },
      ],
    });

    expect(changeEvent.contentChanges).toHaveLength(2);
    expect(changeEvent.contentChanges[0]).toMatchObject({
      rangeOffset: 6,
      rangeLength: 1,
      text: "b",
    });
    expect(changeEvent.contentChanges[1]).toMatchObject({
      rangeOffset: 0,
      rangeLength: 12,
      text: "let b = 2;\nlet c = 3;",
    });
    expect(changeEvent.contentChanges[1].range.end).toMatchObject({
      line: 0,
      character: 12,
    });

    configuration.dispose();
    workspace.dispose();
  });
});