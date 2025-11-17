# AI Code Assistant Extension v2.0

This VS Code extension provides comprehensive AI-powered code editing capabilities by integrating with a local LLM backend. It transforms VS Code into a Cursor-like IDE with advanced AI features.

## 🚀 Features

### Core Features
- **AI: Edit with LLM**: Refactor selected code using AI with a default prompt
- **AI: Edit with Custom Prompt**: Refactor selected code using AI with a custom user prompt
- **Interactive Chat Panel**: Real-time AI conversation with context awareness
- **Inline Completions**: AI-powered code suggestions as you type
- **Context Awareness**: Includes git diff, errors, and file context in AI requests

### Advanced Features
- **Configurable Backend**: Connect to your local FastAPI backend running an LLM
- **Progress Indicators**: Visual feedback during AI processing
- **Error Handling**: Comprehensive error handling with user-friendly messages
- **Toggle Controls**: Enable/disable features via commands
- **Context Integration**: Git diff, file errors, and current file context

## 🛠️ Setup

### 1. Backend Requirements

You need a FastAPI backend running on `http://localhost:8000` with the following endpoints:

#### Code Editing
**POST** `/ai`
```json
{
  "prompt": "Refactor this code",
  "code": "// your selected code here"
}
```

#### Interactive Chat
**POST** `/chat`
```json
{
  "messages": [
    {
      "role": "user",
      "content": "Hello!",
      "timestamp": "2024-01-01T00:00:00Z"
    }
  ],
  "context": {
    "currentFile": {
      "path": "/path/to/file.js",
      "language": "javascript",
      "content": "file content"
    },
    "selectedText": "selected code",
    "gitDiff": "git diff output",
    "errors": [{"message": "error", "severity": 1}]
  }
}
```

#### Inline Completions
**POST** `/completions`
```json
{
  "prompt": "Complete the following code",
  "code": "function test() {\n  return |CURSOR|",
  "position": {"line": 1, "character": 10},
  "context": {
    "currentFile": {
      "path": "/path/to/file.js",
      "language": "javascript"
    }
  }
}
```

### 2. Extension Configuration

The extension can be configured through VS Code settings:

- `ai.backendUrl`: URL of your AI backend (default: `http://localhost:8000`)
- `ai.defaultPrompt`: Default prompt for code editing
- `ai.timeout`: Request timeout in milliseconds (default: 30000)
- `ai.enableInlineCompletions`: Enable AI-powered inline completions (default: true)
- `ai.enableChatPanel`: Enable the AI chat panel (default: true)
- `ai.completionDebounceMs`: Debounce time for completions (default: 500)

## 📖 Usage

### Code Editing
1. **Select Code**: Highlight the code you want to edit
2. **Right-Click**: Choose "AI: Edit with LLM" or "AI: Edit with Custom Prompt"
3. **Wait**: The AI will process your request
4. **Review**: Check the generated code and accept/reject changes

### Interactive Chat
1. **Open Chat Panel**: Look for "AI Chat" in the Explorer sidebar
2. **Type Message**: Ask questions about your code
3. **Get Suggestions**: AI provides actionable suggestions
4. **Use Suggestions**: Click suggestion buttons to apply them

### Inline Completions
1. **Start Typing**: Begin writing code
2. **Wait for Suggestions**: AI completions appear automatically
3. **Accept/Reject**: Use Tab to accept or Escape to reject
4. **Multiple Options**: Cycle through different completion options

### Available Commands
- `AI: Edit with LLM` - Uses the default prompt
- `AI: Edit with Custom Prompt` - Allows custom instructions
- `AI: Test Backend Connection` - Tests connection to the AI backend
- `AI: Toggle Inline Completions` - Enable/disable inline completions
- `AI: Toggle Chat Panel` - Show/hide the chat panel

## 🧪 Testing

### Quick Test
```bash
# Test all features
python test_all_features.py
```

### Manual Testing
1. Start the backend: `python ai_backend.py`
2. Build the extension: `npm run compile`
3. Press `F5` in VS Code to run the extension
4. Test each feature:
   - Select code and use "AI: Edit with LLM"
   - Open the AI Chat panel and ask questions
   - Type code and watch for inline completions

## 🔧 Backend Implementation

### Example FastAPI Backend

```python
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import ollama

app = FastAPI()

class AIRequest(BaseModel):
    prompt: str
    code: str

class ChatRequest(BaseModel):
    messages: list
    context: dict = None

class CompletionRequest(BaseModel):
    prompt: str
    code: str
    position: dict
    context: dict = None

@app.post("/ai")
async def edit_code(request: AIRequest):
    response = ollama.generate(
        model="codellama",
        prompt=f"{request.prompt}\n\nCode:\n```\n{request.code}\n```"
    )
    return {"completion": response['response']}

@app.post("/chat")
async def chat(request: ChatRequest):
    # Convert messages and add context
    messages = [{"role": msg["role"], "content": msg["content"]} 
                for msg in request.messages]
    
    # Add context to last user message
    if messages and messages[-1]["role"] == "user":
        context_info = build_context_info(request.context)
        messages[-1]["content"] += context_info
    
    response = ollama.chat(model="codellama", messages=messages)
    return {"message": response['message']['content']}

@app.post("/completions")
async def get_completions(request: CompletionRequest):
    # Generate completions based on cursor position
    response = ollama.generate(
        model="codellama",
        prompt=f"Complete: {request.code}"
    )
    # Parse and return completion options
    return {"completions": parse_completions(response['response'])}
```

## 🎯 Context Awareness

The extension automatically provides context to the AI:

### File Context
- Current file path and language
- File content
- Selected text

### Git Context
- Current git diff
- Modified files
- Commit information

### Error Context
- Current diagnostics/errors
- Warning messages
- Linting issues

### Usage Context
- Cursor position
- Recent edits
- File history

## 🔍 Troubleshooting

### Common Issues

**"Cannot connect to AI backend"**
- Ensure the backend is running: `python ai_backend.py`
- Check the backend URL in settings
- Verify port 8000 is not blocked

**"No Ollama models found"**
- Install a model: `ollama pull codellama`
- Check Ollama is running: `ollama list`

**"Inline completions not working"**
- Check if inline completions are enabled in settings
- Verify the backend `/completions` endpoint is working
- Try restarting VS Code

**"Chat panel not showing"**
- Check if chat panel is enabled in settings
- Look for "AI Chat" in the Explorer sidebar
- Try the "AI: Toggle Chat Panel" command

### Debug Mode

Enable debug logging in VS Code:
1. Open Command Palette (`Ctrl+Shift+P`)
2. Run "Developer: Toggle Developer Tools"
3. Check Console for extension logs

## 🚀 Next Steps

After getting the basic functionality working, consider:

1. **Custom Models**: Switch between different LLM models
2. **Prompt Templates**: Save and manage custom prompt templates
3. **Code Actions**: Add AI-powered quick fixes and refactorings
4. **Multi-file Context**: Include related files in AI requests
5. **Performance Optimization**: Cache responses and optimize requests
6. **Authentication**: Add API key support for remote backends

## 📄 License

MIT License - See LICENSE file for details.
