@echo off
REM Test script for AI Code Assistant Extension
REM This script helps set up and test the AI backend

echo AI Code Assistant Extension Test Setup
echo ======================================

REM Check if Python is installed
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Python is not installed. Please install Python first.
    pause
    exit /b 1
)

echo ✅ Python is installed

REM Check if pip is installed
pip --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ pip is not installed. Please install pip first.
    pause
    exit /b 1
)

echo ✅ pip is installed

REM Install Python dependencies
echo 📦 Installing Python dependencies...
pip install -r requirements.txt

if %errorlevel% neq 0 (
    echo ❌ Failed to install Python dependencies
    pause
    exit /b 1
)

echo ✅ Python dependencies installed successfully

REM Check if Ollama is installed
ollama --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ⚠️  Ollama is not installed. Please install Ollama from https://ollama.ai/
    echo    After installing Ollama, run: ollama pull codellama
    echo    Then restart this script.
    pause
    exit /b 1
)

echo ✅ Ollama is installed

REM Check if codellama model is available
ollama list | findstr "codellama" >nul 2>&1
if %errorlevel% neq 0 (
    echo 📥 Pulling codellama model (this may take a while)...
    ollama pull codellama
    
    if %errorlevel% neq 0 (
        echo ❌ Failed to install codellama model
        pause
        exit /b 1
    )
    
    echo ✅ codellama model installed successfully
) else (
    echo ✅ codellama model is available
)

REM Start the backend server
echo 🚀 Starting AI backend server...
echo    The server will run on http://localhost:8000
echo    Press Ctrl+C to stop the server
echo.

python ai_backend.py

