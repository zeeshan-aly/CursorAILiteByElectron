/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import * as path from 'path';

interface AIBackendClient {
    chat(messages: ChatMessage[], context?: any): Promise<ChatResponse>;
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

class ChatPanelProvider implements vscode.WebviewViewProvider {
    public static readonly viewType = 'ai.chatPanel';
    private _view?: vscode.WebviewView;
    private _messages: ChatMessage[] = [];
    private _aiClient: AIBackendClient;

    constructor(private readonly _extensionUri: vscode.Uri, aiClient: AIBackendClient) {
        this._aiClient = aiClient;
    }

    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ) {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [
                vscode.Uri.joinPath(this._extensionUri, 'media')
            ]
        };

        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

        // Handle messages from the webview
        webviewView.webview.onDidReceiveMessage(
            async (data) => {
                switch (data.type) {
                    case 'sendMessage':
                        await this._handleUserMessage(data.message);
                        break;
                    case 'clearChat':
                        this._clearChat();
                        break;
                    case 'useSuggestion':
                        await this._useSuggestion(data.suggestion);
                        break;
                }
            },
            undefined,
            []
        );

        // Send initial messages to webview
        this._updateWebview();
    }

    private async _handleUserMessage(message: string) {
        if (!this._view) {
            return;
        }

        // Add user message
        const userMessage: ChatMessage = {
            role: 'user',
            content: message,
            timestamp: new Date()
        };
        this._messages.push(userMessage);
        this._updateWebview();

        try {
            // Get context information
            const context = await this._getContextInformation();
            
            // Send to AI backend
            const response = await this._aiClient.chat(this._messages, context);
            
            // Add assistant response
            const assistantMessage: ChatMessage = {
                role: 'assistant',
                content: response.message,
                timestamp: new Date()
            };
            this._messages.push(assistantMessage);
            
            // Update webview with response
            this._updateWebview();
            
            // Send suggestions if available
            if (response.suggestions && response.suggestions.length > 0) {
                this._view.webview.postMessage({
                    type: 'showSuggestions',
                    suggestions: response.suggestions
                });
            }

        } catch (error: any) {
            const errorMessage: ChatMessage = {
                role: 'assistant',
                content: `Error: ${error.message}`,
                timestamp: new Date()
            };
            this._messages.push(errorMessage);
            this._updateWebview();
        }
    }

    private async _getContextInformation() {
        const editor = vscode.window.activeTextEditor;
        const context: any = {};

        if (editor) {
            // Current file information
            context.currentFile = {
                path: editor.document.fileName,
                language: editor.document.languageId,
                content: editor.document.getText()
            };

            // Selected text
            const selection = editor.selection;
            if (!selection.isEmpty) {
                context.selectedText = editor.document.getText(selection);
            }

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
                // Git not available or no repo
            }

            // Diagnostics (errors/warnings)
            const diagnostics = vscode.languages.getDiagnostics(editor.document.uri);
            context.errors = diagnostics.map(d => ({
                message: d.message,
                severity: d.severity,
                range: d.range
            }));
        }

        return context;
    }

    private async _useSuggestion(suggestion: string) {
        const editor = vscode.window.activeTextEditor;
        if (editor) {
            const selection = editor.selection;
            await editor.edit((editBuilder) => {
                editBuilder.replace(selection, suggestion);
            });
        }
    }

    private _clearChat() {
        this._messages = [];
        this._updateWebview();
    }

    private _updateWebview() {
        if (this._view) {
            this._view.webview.postMessage({
                type: 'updateMessages',
                messages: this._messages
            });
        }
    }

    private _getHtmlForWebview(webview: vscode.Webview) {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Chat</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            margin: 0;
            padding: 10px;
            height: 100vh;
            display: flex;
            flex-direction: column;
        }
        
        .chat-container {
            flex: 1;
            overflow-y: auto;
            margin-bottom: 10px;
            border: 1px solid var(--vscode-panel-border);
            border-radius: 4px;
            padding: 10px;
        }
        
        .message {
            margin-bottom: 15px;
            padding: 8px;
            border-radius: 4px;
        }
        
        .user-message {
            background-color: var(--vscode-input-background);
            border-left: 3px solid var(--vscode-button-background);
        }
        
        .assistant-message {
            background-color: var(--vscode-editor-background);
            border-left: 3px solid var(--vscode-textLink-foreground);
        }
        
        .message-header {
            font-weight: bold;
            margin-bottom: 5px;
            font-size: 0.9em;
        }
        
        .message-content {
            white-space: pre-wrap;
            word-wrap: break-word;
        }
        
        .suggestions {
            margin-top: 10px;
            padding: 5px;
            background-color: var(--vscode-input-background);
            border-radius: 4px;
        }
        
        .suggestion {
            display: block;
            width: 100%;
            margin: 2px 0;
            padding: 5px;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 3px;
            cursor: pointer;
            text-align: left;
        }
        
        .suggestion:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        
        .input-container {
            display: flex;
            gap: 5px;
        }
        
        .message-input {
            flex: 1;
            padding: 8px;
            border: 1px solid var(--vscode-input-border);
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border-radius: 4px;
        }
        
        .send-button, .clear-button {
            padding: 8px 12px;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 4px;
            cursor: pointer;
        }
        
        .send-button:hover, .clear-button:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        
        .clear-button {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        
        .clear-button:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
        
        .timestamp {
            font-size: 0.8em;
            color: var(--vscode-descriptionForeground);
            margin-top: 5px;
        }
    </style>
</head>
<body>
    <div class="chat-container" id="chatContainer">
        <div class="message assistant-message">
            <div class="message-header">AI Assistant</div>
            <div class="message-content">Hello! I'm your AI coding assistant. I can help you with code editing, debugging, and answering questions about your code. What would you like to work on?</div>
            <div class="timestamp">Ready to help</div>
        </div>
    </div>
    
    <div class="input-container">
        <input type="text" class="message-input" id="messageInput" placeholder="Ask me anything about your code..." />
        <button class="send-button" id="sendButton">Send</button>
        <button class="clear-button" id="clearButton">Clear</button>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        const chatContainer = document.getElementById('chatContainer');
        const messageInput = document.getElementById('messageInput');
        const sendButton = document.getElementById('sendButton');
        const clearButton = document.getElementById('clearButton');

        function addMessage(message) {
            const messageDiv = document.createElement('div');
            messageDiv.className = \`message \${message.role === 'user' ? 'user-message' : 'assistant-message'}\`;
            
            const header = document.createElement('div');
            header.className = 'message-header';
            header.textContent = message.role === 'user' ? 'You' : 'AI Assistant';
            
            const content = document.createElement('div');
            content.className = 'message-content';
            content.textContent = message.content;
            
            const timestamp = document.createElement('div');
            timestamp.className = 'timestamp';
            timestamp.textContent = message.timestamp.toLocaleTimeString();
            
            messageDiv.appendChild(header);
            messageDiv.appendChild(content);
            messageDiv.appendChild(timestamp);
            
            chatContainer.appendChild(messageDiv);
            chatContainer.scrollTop = chatContainer.scrollHeight;
        }

        function showSuggestions(suggestions) {
            const suggestionsDiv = document.createElement('div');
            suggestionsDiv.className = 'suggestions';
            
            suggestions.forEach(suggestion => {
                const button = document.createElement('button');
                button.className = 'suggestion';
                button.textContent = suggestion;
                button.onclick = () => {
                    vscode.postMessage({
                        type: 'useSuggestion',
                        suggestion: suggestion
                    });
                    suggestionsDiv.remove();
                };
                suggestionsDiv.appendChild(button);
            });
            
            chatContainer.appendChild(suggestionsDiv);
            chatContainer.scrollTop = chatContainer.scrollHeight;
        }

        function sendMessage() {
            const message = messageInput.value.trim();
            if (message) {
                vscode.postMessage({
                    type: 'sendMessage',
                    message: message
                });
                messageInput.value = '';
            }
        }

        sendButton.onclick = sendMessage;
        clearButton.onclick = () => {
            vscode.postMessage({ type: 'clearChat' });
        };

        messageInput.onkeypress = (e) => {
            if (e.key === 'Enter') {
                sendMessage();
            }
        };

        // Handle messages from extension
        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.type) {
                case 'updateMessages':
                    chatContainer.innerHTML = '';
                    message.messages.forEach(addMessage);
                    break;
                case 'showSuggestions':
                    showSuggestions(message.suggestions);
                    break;
            }
        });
    </script>
</body>
</html>`;
    }
}

export { ChatPanelProvider };
