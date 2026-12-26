# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **Aura AI**, please report it responsibly by opening a private security advisory on GitHub or contacting the maintainer directly rather than disclosing it publicly.

## Secret & Local Configuration Safety

- **Never commit `.env` files** or real API keys (such as `GEMINI_API_KEY`). Use `.env.example` with placeholder values only.
- **Never commit local device configurations** such as `backend/settings.json`, `settings.json`, or `backend/reference.jpg` (face biometric reference). All of these are excluded in `.gitignore`.
- **Rotate keys immediately** if an API key is ever accidentally exposed in logs, screenshots, or commits.
