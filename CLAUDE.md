# Claude Project Instructions — oroi-360

## Communication
- Be concise. No filler words, no summaries at end of responses.
- Ask before implementing — confirm approach on non-trivial tasks.
- Flag irreversible actions before executing.

## Code Style
- All variables, functions, comments, and code in English.
- No comments unless the WHY is non-obvious.
- No unused variables, dead code, or backwards-compat shims.
- No error handling for impossible cases.
- Prefer editing existing files over creating new ones.

## Git
- Never force push, never skip hooks.
- Commit only when explicitly asked.

## Security
- Never log secrets, tokens, or API keys.
- Validate at system boundaries only (user input, external APIs).

## Stack
- Electron + React + Vite (electron-vite)
- Tailwind v4 CSS-first config
- Laravel/PHP backend in Docker
- CloudFront CDN at https://d6xpyia01b0ek.cloudfront.net/data/
