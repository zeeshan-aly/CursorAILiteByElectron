#!/usr/bin/env python3
"""
Enhanced FastAPI backend for AI Code Assistant extension.
This example uses Ollama to provide LLM functionality with chat and completion support.

Install dependencies:
pip install fastapi uvicorn ollama

Run the server:
python ai_backend.py
"""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import ollama
import uvicorn
import json

app = FastAPI(title="AI Code Assistant Backend", version="2.0.0")

# Request/Response Models
class AIRequest(BaseModel):
    prompt: str
    code: str

class AIResponse(BaseModel):
    completion: str

class ChatMessage(BaseModel):
    role: str  # 'user' or 'assistant'
    content: str
    timestamp: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    context: Optional[Dict[str, Any]] = None

class ChatResponse(BaseModel):
    message: str
    suggestions: Optional[List[str]] = None

class CompletionRequest(BaseModel):
    prompt: str
    code: str
    position: Dict[str, int]
    context: Optional[Dict[str, Any]] = None

class CompletionResponse(BaseModel):
    completions: List[str]

@app.get("/")
async def root():
    return {"message": "AI Code Assistant Backend v2.0 is running"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

@app.post("/ai")
async def edit_code(request: AIRequest):
    try:
        # Check if Ollama is available
        try:
            models = ollama.list()
            if not models['models']:
                raise HTTPException(status_code=500, detail="No Ollama models found. Please install a model like 'ollama pull codellama'")
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Ollama not available: {str(e)}")

        # Create a comprehensive prompt for code editing
        system_prompt = """You are an expert software developer. Your task is to improve the given code based on the user's request.

Guidelines:
- Maintain the original functionality
- Improve code quality, readability, and maintainability
- Follow best practices for the programming language
- Add appropriate comments where helpful
- Ensure the code is production-ready
- Only return the improved code, no explanations unless specifically requested"""

        user_prompt = f"{request.prompt}\n\nCode to improve:\n```\n{request.code}\n```"

        # Generate response using Ollama
        response = ollama.generate(
            model="codellama",  # You can change this to any model you have installed
            prompt=user_prompt,
            system=system_prompt,
            options={
                "temperature": 0.1,  # Lower temperature for more consistent results
                "top_p": 0.9,
                "max_tokens": 2048
            }
        )
        
        completion = response['response'].strip()
        
        # Clean up the response to extract just the code
        if "```" in completion:
            # Extract code from markdown code blocks
            lines = completion.split('\n')
            code_lines = []
            in_code_block = False
            
            for line in lines:
                if line.strip().startswith('```'):
                    in_code_block = not in_code_block
                    continue
                if in_code_block:
                    code_lines.append(line)
            
            if code_lines:
                completion = '\n'.join(code_lines)
        
        return AIResponse(completion=completion)
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing request: {str(e)}")

@app.post("/chat")
async def chat(request: ChatRequest):
    try:
        # Check if Ollama is available
        try:
            models = ollama.list()
            if not models['models']:
                raise HTTPException(status_code=500, detail="No Ollama models found. Please install a model like 'ollama pull codellama'")
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Ollama not available: {str(e)}")

        # Build context-aware system prompt
        system_prompt = """You are an expert AI coding assistant integrated into VS Code. You help developers with:
- Code editing and refactoring
- Debugging and error fixing
- Code review and optimization
- Explaining code concepts
- Providing coding suggestions

Guidelines:
- Be concise but helpful
- Provide actionable suggestions when appropriate
- Consider the current file context and git changes
- Focus on practical solutions
- Use proper code formatting"""

        # Add context information to the prompt if available
        context_info = ""
        if request.context:
            if request.context.get('currentFile'):
                file_info = request.context['currentFile']
                context_info += f"\nCurrent file: {file_info.get('path', 'Unknown')} ({file_info.get('language', 'Unknown language')})"
            
            if request.context.get('selectedText'):
                context_info += f"\nSelected text: {request.context['selectedText']}"
            
            if request.context.get('gitDiff'):
                context_info += f"\nGit changes: {request.context['gitDiff'][:500]}..."  # Limit git diff length
            
            if request.context.get('errors'):
                errors = request.context['errors']
                context_info += f"\nCurrent errors: {len(errors)} error(s) found"
                for error in errors[:3]:  # Show first 3 errors
                    context_info += f"\n- {error.get('message', 'Unknown error')}"

        # Convert messages to Ollama format
        messages = []
        for msg in request.messages:
            messages.append({
                "role": msg.role,
                "content": msg.content
            })

        # Add context to the last user message
        if messages and messages[-1]["role"] == "user":
            messages[-1]["content"] += context_info

        # Generate response using Ollama chat
        response = ollama.chat(
            model="codellama",
            messages=messages,
            options={
                "temperature": 0.3,
                "top_p": 0.9,
                "max_tokens": 1024
            }
        )
        
        message = response['message']['content'].strip()
        
        # Generate suggestions based on the conversation
        suggestions = []
        if "error" in message.lower() or "fix" in message.lower():
            suggestions = [
                "Fix this error",
                "Add error handling",
                "Refactor this code"
            ]
        elif "function" in message.lower() or "method" in message.lower():
            suggestions = [
                "Add documentation",
                "Optimize performance",
                "Add unit tests"
            ]

        return ChatResponse(message=message, suggestions=suggestions)
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing chat request: {str(e)}")

@app.post("/completions")
async def get_completions(request: CompletionRequest):
    try:
        # Check if Ollama is available
        try:
            models = ollama.list()
            if not models['models']:
                raise HTTPException(status_code=500, detail="No Ollama models found. Please install a model like 'ollama pull codellama'")
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Ollama not available: {str(e)}")

        # Create completion-specific prompt
        system_prompt = """You are an expert code completion assistant. Provide concise, accurate code completions.

Guidelines:
- Complete the current line or function
- Follow the existing code style
- Provide syntactically correct code
- Be concise (1-3 lines typically)
- Don't repeat existing code
- Focus on the most likely completion"""

        # Build context for completion
        context_lines = request.code.split('\n')
        cursor_line = request.position['line']
        cursor_char = request.position['character']
        
        # Find the current line and what needs to be completed
        if cursor_line < len(context_lines):
            current_line = context_lines[cursor_line]
            before_cursor = current_line[:cursor_char]
            after_cursor = current_line[cursor_char:]
            
            # Create completion prompt
            completion_prompt = f"""Complete the following code at the cursor position (marked with |CURSOR|):

{request.code}

Focus on completing: {before_cursor}|CURSOR|{after_cursor}

Provide 2-3 different completion options, each on a new line starting with "OPTION:"
"""

        else:
            completion_prompt = f"""Complete the following code:

{request.code}

Provide 2-3 different completion options, each on a new line starting with "OPTION:"
"""

        # Generate completions using Ollama
        response = ollama.generate(
            model="codellama",
            prompt=completion_prompt,
            system=system_prompt,
            options={
                "temperature": 0.2,  # Lower temperature for more predictable completions
                "top_p": 0.8,
                "max_tokens": 512
            }
        )
        
        completion_text = response['response'].strip()
        
        # Parse completion options
        completions = []
        lines = completion_text.split('\n')
        
        for line in lines:
            if line.strip().startswith('OPTION:'):
                option = line.replace('OPTION:', '').strip()
                if option:
                    completions.append(option)
            elif line.strip() and not line.strip().startswith('```'):
                # If no OPTION: prefix, treat each non-empty line as a completion
                completions.append(line.strip())
        
        # Limit to 3 completions and clean them up
        completions = completions[:3]
        cleaned_completions = []
        
        for completion in completions:
            # Remove common prefixes and clean up
            cleaned = completion.strip()
            if cleaned and len(cleaned) > 2:  # Only include meaningful completions
                cleaned_completions.append(cleaned)
        
        return CompletionResponse(completions=cleaned_completions)
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing completion request: {str(e)}")

if __name__ == "__main__":
    print("Starting AI Code Assistant Backend v2.0...")
    print("Features:")
    print("- Code editing (/ai)")
    print("- Interactive chat (/chat)")
    print("- Inline completions (/completions)")
    print("- Context awareness (git diff, errors, file info)")
    print("\nMake sure Ollama is installed and running with a model like 'codellama'")
    print("Install Ollama: https://ollama.ai/")
    print("Pull a model: ollama pull codellama")
    uvicorn.run(app, host="0.0.0.0", port=8000)
