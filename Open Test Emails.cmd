@echo off
setlocal
if not exist "%~dp0.local\password-reset-mail" (
  echo No local test emails yet. Start EazyHealth and request a password reset first.
  echo These are private previews, not emails sent to an inbox.
  pause
  exit /b 0
)
echo Open the newest HTML file in this folder. It contains a private reset link.
echo Do not share or upload these files. No real email has been sent.
explorer.exe "%~dp0.local\password-reset-mail"
endlocal
