/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';

interface AIBackendClient {
    getCompletions(request: CompletionRequest): Promise<CompletionResponse>;
}

interface CompletionRequest {
    prompt: string;
    code: string;
    position: {
        line: number;
        character: number;
    };
    context?: {
        currentFile?: string;
        gitDiff?: string;
        errors?: string[];
    };
}

interface CompletionResponse {
    completions: string[];
}

export class AIInlineCompletionProvider implements vscode.InlineCompletionItemProvider {
    private _aiClient: AIBackendClient;
    private _debounceTimer: NodeJS.Timeout | undefined;
    private _lastRequest: string = '';

    constructor(aiClient: AIBackendClient) {
        this._aiClient = aiClient;
    }

    async provideInlineCompletionItems(
        document: vscode.TextDocument,
        position: vscode.Position,
        context: vscode.InlineCompletionContext,
        token: vscode.CancellationToken
    ): Promise<vscode.InlineCompletionItem[] | vscode.InlineCompletionList | null | undefined> {
        
        // Don't provide completions if user is typing quickly
        if (context.triggerKind === vscode.InlineCompletionTriggerKind.Automatic) {
            return this._debouncedCompletion(document, position, context, token);
        }

        return this._getCompletions(document, position, context, token);
    }

    private _debouncedCompletion(
        document: vscode.TextDocument,
        position: vscode.Position,
        context: vscode.InlineCompletionContext,
        token: vscode.CancellationToken
    ): Promise<vscode.InlineCompletionItem[] | vscode.InlineCompletionList | null | undefined> {
        
        return new Promise((resolve) => {
            if (this._debounceTimer) {
                clearTimeout(this._debounceTimer);
            }

            this._debounceTimer = setTimeout(async () => {
                try {
                    const result = await this._getCompletions(document, position, context, token);
                    resolve(result);
                } catch (error) {
                    resolve(null);
                }
            }, 500); // 500ms debounce
        });
    }

    private async _getCompletions(
        document: vscode.TextDocument,
        position: vscode.Position,
        context: vscode.InlineCompletionContext,
        token: vscode.CancellationToken
    ): Promise<vscode.InlineCompletionItem[] | vscode.InlineCompletionList | null | undefined> {
        
        try {
            // Get the current line and some context
            const line = document.lineAt(position.line);
            const lineText = line.text;
            const beforeCursor = lineText.substring(0, position.character);
            
            // Only provide completions for meaningful contexts
            if (!this._shouldProvideCompletion(beforeCursor, context)) {
                return null;
            }

            // Get surrounding context
            const contextLines = this._getContextLines(document, position);
            const contextText = contextLines.join('\n');

            // Create completion request
            const request: CompletionRequest = {
                prompt: `Complete the following code. Provide a concise, accurate completion that follows best practices:`,
                code: contextText,
                position: {
                    line: position.line,
                    character: position.character
                },
                context: await this._getContextInformation(document)
            };

            // Check if this is the same request as before
            const requestKey = JSON.stringify(request);
            if (requestKey === this._lastRequest) {
                return null;
            }
            this._lastRequest = requestKey;

            // Get completions from AI
            const response = await this._aiClient.getCompletions(request);
            
            if (!response.completions || response.completions.length === 0) {
                return null;
            }

            // Convert to VS Code completion items
            const items: vscode.InlineCompletionItem[] = response.completions.map((completion: string, index: number) => {
                // Clean up the completion
                const cleanCompletion = this._cleanCompletion(completion, beforeCursor);
                
                return {
                    insertText: cleanCompletion,
                    range: new vscode.Range(position, position),
                    sortText: `ai_${index}`,
                    filterText: beforeCursor,
                    command: {
                        title: 'Accept AI Completion',
                        command: 'ai.acceptCompletion',
                        arguments: [cleanCompletion]
                    }
                };
            });

            return new vscode.InlineCompletionList(items);

        } catch (error) {
            console.error('AI completion error:', error);
            return null;
        }
    }

    private _shouldProvideCompletion(beforeCursor: string, context: vscode.InlineCompletionContext): boolean {
        // Don't provide completions in comments or strings
        if (this._isInCommentOrString(beforeCursor)) {
            return false;
        }

        // Don't provide completions for very short contexts
        if (beforeCursor.trim().length < 3) {
            return false;
        }

        // Don't provide completions if user just typed a space or common characters
        const lastChar = beforeCursor[beforeCursor.length - 1];
        if ([' ', '\t', '(', ')', '{', '}', '[', ']', ';', ','].includes(lastChar)) {
            return false;
        }

        return true;
    }

    private _isInCommentOrString(text: string): boolean {
        // Simple heuristic to detect comments and strings
        const lines = text.split('\n');
        const currentLine = lines[lines.length - 1];
        
        // Check for comment markers
        if (currentLine.includes('//') || currentLine.includes('/*') || currentLine.includes('#')) {
            return true;
        }
        
        // Check for string quotes
        const singleQuotes = (currentLine.match(/'/g) || []).length;
        const doubleQuotes = (currentLine.match(/"/g) || []).length;
        const backticks = (currentLine.match(/`/g) || []).length;
        
        return (singleQuotes % 2 === 1) || (doubleQuotes % 2 === 1) || (backticks % 2 === 1);
    }

    private _getContextLines(document: vscode.TextDocument, position: vscode.Position): string[] {
        const startLine = Math.max(0, position.line - 10);
        const endLine = Math.min(document.lineCount - 1, position.line + 5);
        
        const lines: string[] = [];
        for (let i = startLine; i <= endLine; i++) {
            const line = document.lineAt(i);
            if (i === position.line) {
                // Add cursor marker
                lines.push(line.text.substring(0, position.character) + '|CURSOR|' + line.text.substring(position.character));
            } else {
                lines.push(line.text);
            }
        }
        
        return lines;
    }

    private async _getContextInformation(document: vscode.TextDocument): Promise<any> {
        const context: any = {};

        // Current file information
        context.currentFile = {
            path: document.fileName,
            language: document.languageId,
            content: document.getText()
        };

        // Git diff
        try {
            const gitExtension = vscode.extensions.getExtension('vscode.git')?.exports;
            if (gitExtension) {
                const repo = gitExtension.getAPI(1).repositories[0];
                if (repo) {
                    const diff = await repo.diff();
                    context.gitDiff = diff;
                }
            }
        } catch (error) {
            // Git not available
        }

        // Diagnostics
        const diagnostics = vscode.languages.getDiagnostics(document.uri);
        context.errors = diagnostics.map(d => ({
            message: d.message,
            severity: d.severity,
            range: d.range
        }));

        return context;
    }

    private _cleanCompletion(completion: string, beforeCursor: string): string {
        // Remove common prefixes that might be duplicated
        const lines = completion.split('\n');
        let cleanLines = lines;

        // Remove the first line if it's the same as the current line
        if (lines.length > 1 && lines[0].trim() === beforeCursor.trim()) {
            cleanLines = lines.slice(1);
        }

        // Remove cursor markers
        cleanLines = cleanLines.map(line => line.replace(/\|CURSOR\|/g, ''));

        return cleanLines.join('\n').trim();
    }
}

