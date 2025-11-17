@echo off
echo AI Code Assistant Extension - Setup Script
echo ========================================

echo.
echo Step 1: Installing Python dependencies...
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo ❌ Failed to install Python dependencies
    pause
    exit /b 1
)
echo ✅ Python dependencies installed

echo.
echo Step 2: Checking Ollama installation...
ollama --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ⚠️  Ollama is not installed. Please install from https://ollama.ai/
    echo    After installing, run: ollama pull codellama
    pause
    exit /b 1
)
echo ✅ Ollama is installed

echo.
echo Step 3: Checking for codellama model...
ollama list | findstr "codellama" >nul 2>&1
if %errorlevel% neq 0 (
    echo 📥 Installing codellama model (this may take a while)...
    ollama pull codellama
    if %errorlevel% neq 0 (
        echo ❌ Failed to install codellama model
        pause
        exit /b 1
    )
    echo ✅ codellama model installed
) else (
    echo ✅ codellama model is available
)

echo.
echo Step 4: Building VS Code extension...
npm run compile
if %errorlevel% neq 0 (
    echo ❌ Failed to build extension
    pause
    exit /b 1
)
echo ✅ Extension built successfully

echo.
echo 🎉 Setup Complete!
echo.
echo Next steps:
echo 1. Start the AI backend: python ai_backend.py
echo 2. Open VS Code and press F5 to run the extension
echo 3. Try the AI features:
echo    - Select code and right-click for "AI: Edit with LLM"
echo    - Look for "AI Chat" in the Explorer sidebar
echo    - Type code to see inline completions
echo.
pause

