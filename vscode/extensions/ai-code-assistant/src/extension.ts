/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import { ChatPanelProvider } from './chatPanel';
import { AIInlineCompletionProvider } from './inlineCompletions';

interface AIRequest {
    prompt: string;
    code: string;
}

interface AIResponse {
    completion: string;
}

interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

interface ChatRequest {
    messages: ChatMessage[];
    context?: {
        currentFile?: string;
        selectedText?: string;
        gitDiff?: string;
        errors?: string[];
    };
}

interface ChatResponse {
    message: string;
    suggestions?: string[];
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

class AIBackendClient {
    private baseUrl: string;
    private timeout: number;

    constructor(baseUrl: string, timeout: number = 30000) {
        this.baseUrl = baseUrl;
        this.timeout = timeout;
    }

    async editCode(prompt: string, code: string): Promise<string> {
        const requestBody: AIRequest = {
            prompt,
            code
        };

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.timeout);

            const response = await fetch(`${this.baseUrl}/ai`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json() as AIResponse;
            return data.completion;
        } catch (error: any) {
            if (error.name === 'AbortError') {
                throw new Error('Request timed out. Please try again.');
            }
            throw error;
        }
    }

    async chat(messages: ChatMessage[], context?: any): Promise<ChatResponse> {
        const requestBody: ChatRequest = {
            messages,
            context
        };

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.timeout);

            const response = await fetch(`${this.baseUrl}/chat`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json() as ChatResponse;
            return data;
        } catch (error: any) {
            if (error.name === 'AbortError') {
                throw new Error('Request timed out. Please try again.');
            }
            throw error;
        }
    }

    async getCompletions(request: CompletionRequest): Promise<CompletionResponse> {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.timeout);

            const response = await fetch(`${this.baseUrl}/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(request),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json() as CompletionResponse;
            return data;
        } catch (error: any) {
            if (error.name === 'AbortError') {
                throw new Error('Request timed out. Please try again.');
            }
            throw error;
        }
    }
}

export async function activate(context: vscode.ExtensionContext) {
    console.log('AI Code Assistant extension is now active!');

    // Get configuration
    const config = vscode.workspace.getConfiguration('ai');
    const backendUrl = config.get<string>('backendUrl', 'http://localhost:8000');
    const defaultPrompt = config.get<string>('defaultPrompt', 'Refactor this code to improve readability and maintainability');
    const timeout = config.get<number>('timeout', 30000);
    const enableInlineCompletions = config.get<boolean>('enableInlineCompletions', true);
    const enableChatPanel = config.get<boolean>('enableChatPanel', true);

    const aiClient = new AIBackendClient(backendUrl, timeout);

    // Register AI Edit with LLM command
    const editWithLLMCommand = vscode.commands.registerCommand('ai.editWithLLM', async () => {
        await executeAIEdit(aiClient, defaultPrompt);
    });

    // Register AI Edit with Custom Prompt command
    const editWithCustomPromptCommand = vscode.commands.registerCommand('ai.editWithCustomPrompt', async () => {
        const prompt = await vscode.window.showInputBox({
            prompt: 'Enter your custom prompt for the AI',
            placeHolder: 'e.g., Add error handling to this code',
            value: defaultPrompt
        });

        if (prompt) {
            await executeAIEdit(aiClient, prompt);
        }
    });

    // Register Chat Panel
    let chatPanelProvider: ChatPanelProvider | undefined;
    if (enableChatPanel) {
        chatPanelProvider = new ChatPanelProvider(context.extensionUri, aiClient);
        const chatPanelRegistration = vscode.window.registerWebviewViewProvider(
            ChatPanelProvider.viewType,
            chatPanelProvider
        );
        context.subscriptions.push(chatPanelRegistration);
    }

    // Register Inline Completions
    let completionProvider: AIInlineCompletionProvider | undefined;
    if (enableInlineCompletions) {
        completionProvider = new AIInlineCompletionProvider(aiClient);
        const completionRegistration = vscode.languages.registerInlineCompletionItemProvider(
            { scheme: 'file' },
            completionProvider
        );
        context.subscriptions.push(completionRegistration);
    }

    // Register additional commands
    const testBackendCommand = vscode.commands.registerCommand('ai.testBackend', async () => {
        await testBackendConnection(aiClient);
    });

    const toggleInlineCompletionsCommand = vscode.commands.registerCommand('ai.toggleInlineCompletions', async () => {
        const currentValue = config.get<boolean>('enableInlineCompletions', true);
        await config.update('enableInlineCompletions', !currentValue, vscode.ConfigurationTarget.Global);
        vscode.window.showInformationMessage(
            `Inline completions ${!currentValue ? 'enabled' : 'disabled'}. Restart VS Code to apply changes.`
        );
    });

    const toggleChatPanelCommand = vscode.commands.registerCommand('ai.toggleChatPanel', async () => {
        const currentValue = config.get<boolean>('enableChatPanel', true);
        await config.update('enableChatPanel', !currentValue, vscode.ConfigurationTarget.Global);
        vscode.window.showInformationMessage(
            `Chat panel ${!currentValue ? 'enabled' : 'disabled'}. Restart VS Code to apply changes.`
        );
    });

    context.subscriptions.push(
        editWithLLMCommand, 
        editWithCustomPromptCommand,
        testBackendCommand,
        toggleInlineCompletionsCommand,
        toggleChatPanelCommand
    );
}

async function executeAIEdit(aiClient: AIBackendClient, prompt: string): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showErrorMessage('No active editor found.');
        return;
    }

    const selection = editor.selection;
    if (selection.isEmpty) {
        vscode.window.showErrorMessage('No code selected. Please select the code you want to edit.');
        return;
    }

    const selectedCode = editor.document.getText(selection);
    if (!selectedCode.trim()) {
        vscode.window.showErrorMessage('Selected text is empty.');
        return;
    }

    // Show progress indicator
    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: "AI is processing your code...",
        cancellable: false
    }, async (progress) => {
        try {
            progress.report({ increment: 0, message: "Sending request to AI backend..." });
            
            const completion = await aiClient.editCode(prompt, selectedCode);
            
            progress.report({ increment: 50, message: "Received response, applying changes..." });
            
            if (!completion || !completion.trim()) {
                vscode.window.showErrorMessage('AI returned no result.');
                return;
            }

            // Apply the changes
            await editor.edit((editBuilder) => {
                editBuilder.replace(selection, completion);
            });

            progress.report({ increment: 100, message: "Changes applied successfully!" });
            
            vscode.window.showInformationMessage('AI code edit completed successfully!');
        } catch (error: any) {
            console.error('AI edit error:', error);
            
            let errorMessage = 'Error contacting AI backend: ';
            if (error.message.includes('fetch')) {
                errorMessage += 'Unable to connect to AI backend. Please ensure the server is running at the configured URL.';
            } else if (error.message.includes('timeout')) {
                errorMessage += 'Request timed out. The AI backend may be overloaded.';
            } else {
                errorMessage += error.message;
            }
            
            vscode.window.showErrorMessage(errorMessage);
        }
    });
}

async function testBackendConnection(aiClient: AIBackendClient): Promise<void> {
    try {
        // Test basic connectivity
        const response = await fetch(`${aiClient['baseUrl']}/health`);
        
        if (response.ok) {
            const data = await response.json() as { status: string };
            vscode.window.showInformationMessage(`✅ Backend is healthy: ${data.status}`);
        } else {
            vscode.window.showErrorMessage(`❌ Backend returned status: ${response.status}`);
        }
    } catch (error: any) {
        vscode.window.showErrorMessage(`❌ Cannot connect to backend: ${error.message}`);
    }
}

export function deactivate() {
    console.log('AI Code Assistant extension is now deactivated.');
}
