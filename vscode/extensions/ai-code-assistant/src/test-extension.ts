/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import * as path from 'path';

export function activate(context: vscode.ExtensionContext) {
    console.log('AI Code Assistant Test Extension is now active!');

    // Register test command
    const testCommand = vscode.commands.registerCommand('ai.testBackend', async () => {
        await testBackendConnection();
    });

    context.subscriptions.push(testCommand);
}

async function testBackendConnection(): Promise<void> {
    const config = vscode.workspace.getConfiguration('ai');
    const backendUrl = config.get<string>('backendUrl', 'http://localhost:8000');

    try {
        // Test basic connectivity
        const response = await fetch(`${backendUrl}/health`);
        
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
    console.log('AI Code Assistant Test Extension is now deactivated.');
}
