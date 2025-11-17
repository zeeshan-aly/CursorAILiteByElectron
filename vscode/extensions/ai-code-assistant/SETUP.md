# AI Code Assistant Extension - Complete Setup Guide

This guide will help you set up the AI Code Assistant extension for VS Code with local LLM integration.

## 🚀 Quick Start

### 1. Install Ollama

**Windows:**
- Download from [https://ollama.ai/](https://ollama.ai/)
- Run the installer
- Open Command Prompt and verify: `ollama --version`

**macOS:**
```bash
brew install ollama
```

**Linux:**
```bash
curl -fsSL https://ollama.ai/install.sh | sh
```

### 2. Install a Code Model

```bash
# Install CodeLlama (recommended for code editing)
ollama pull codellama

# Alternative models you can try:
# ollama pull deepseek-coder
# ollama pull starcoder2
```

### 3. Set Up Python Backend

```bash
# Navigate to the extension directory
cd vscode/extensions/ai-code-assistant

# Install Python dependencies
pip install -r requirements.txt

# Start the backend server
python ai_backend.py
```

### 4. Build and Install Extension

```bash
# Install Node.js dependencies
npm install

# Compile the extension
npm run compile

# In VS Code, press F5 to run the extension in a new window
```

## 🔧 Configuration

### Extension Settings

Open VS Code settings and search for "AI Code Assistant":

- **Backend URL**: `http://localhost:8000` (default)
- **Default Prompt**: Customize the default AI prompt
- **Timeout**: Request timeout in milliseconds (default: 30000)

### Backend Configuration

Edit `ai_backend.py` to customize:

- **Model**: Change `model="codellama"` to your preferred model
- **Temperature**: Adjust creativity (0.1 = conservative, 0.7 = creative)
- **Max Tokens**: Limit response length

## 📖 Usage

### Basic Usage

1. **Select Code**: Highlight the code you want to edit
2. **Right-Click**: Choose "AI: Edit with LLM" or "AI: Edit with Custom Prompt"
3. **Wait**: The AI will process your request
4. **Review**: Check the generated code and accept/reject changes

### Available Commands

- `AI: Edit with LLM` - Uses the default prompt
- `AI: Edit with Custom Prompt` - Allows custom instructions
- `AI: Test Backend` - Tests connection to the AI backend

### Example Prompts

- "Add error handling to this function"
- "Refactor this code to use async/await"
- "Add comprehensive JSDoc comments"
- "Optimize this code for performance"
- "Convert this to TypeScript"

## 🧪 Testing

### Test Backend Connection

Run the test script:

**Windows:**
```cmd
test_backend.bat
```

**macOS/Linux:**
```bash
./test_backend.sh
```

### Manual Testing

1. Start the backend: `python ai_backend.py`
2. Open VS Code with the extension
3. Create a test file with some code
4. Select code and use "AI: Edit with LLM"
5. Verify the AI response

## 🔍 Troubleshooting

### Common Issues

**"Cannot connect to AI backend"**
- Ensure the backend is running: `python ai_backend.py`
- Check the backend URL in settings
- Verify port 8000 is not blocked

**"No Ollama models found"**
- Install a model: `ollama pull codellama`
- Check Ollama is running: `ollama list`

**"Request timed out"**
- Increase timeout in settings
- Check if the model is loading (first request takes longer)
- Try a smaller model

**"AI returned no result"**
- Check the backend logs for errors
- Verify the model is working: `ollama run codellama`
- Try a different prompt

### Debug Mode

Enable debug logging in VS Code:

1. Open Command Palette (`Ctrl+Shift+P`)
2. Run "Developer: Toggle Developer Tools"
3. Check Console for extension logs

### Backend Logs

The backend will show detailed logs when running:
- Request/response details
- Model loading status
- Error messages

## 🛠️ Development

### Building the Extension

```bash
# Watch mode for development
npm run watch

# One-time build
npm run compile
```

### Testing Changes

1. Make changes to `src/extension.ts`
2. Run `npm run compile`
3. Press `F5` in VS Code to test in a new window

### Backend Development

The backend is a standard FastAPI application. You can:

- Add new endpoints
- Modify the AI prompt system
- Integrate different LLM providers
- Add authentication/rate limiting

## 📚 API Reference

### Backend API

**POST** `/ai`

Request:
```json
{
  "prompt": "string",
  "code": "string"
}
```

Response:
```json
{
  "completion": "string"
}
```

**GET** `/health`

Response:
```json
{
  "status": "healthy"
}
```

### Extension API

The extension provides these commands:

- `ai.editWithLLM` - Edit with default prompt
- `ai.editWithCustomPrompt` - Edit with custom prompt
- `ai.testBackend` - Test backend connection

## 🎯 Next Steps

After getting the basic functionality working, consider:

1. **Chat Panel**: Add a webview for interactive AI chat
2. **Inline Completions**: Implement `InlineCompletionProvider`
3. **Context Awareness**: Include git diff, errors, and file context
4. **Multiple Models**: Support switching between different LLMs
5. **Custom Prompts**: Save and manage custom prompt templates
6. **Code Actions**: Add AI-powered quick fixes and refactorings

## 📄 License

MIT License - See LICENSE file for details.

