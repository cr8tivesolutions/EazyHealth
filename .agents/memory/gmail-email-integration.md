---
name: Gmail email integration
description: Sending real email from an api-server via the Replit google-mail connector proxy.
---

Send mail through the Gmail connector using `@replit/connectors-sdk` (installed in the server package, NOT workspace root — the code_execution sandbox at root cannot import it).

- `new ReplitConnectors().proxy("google-mail", "/gmail/v1/users/me/messages/send", { method, headers, body })` returns a raw `fetch` Response — call `.json()`/`.text()` yourself and check `.ok`. Never cache the client.
- Body is `{ raw }` where `raw` is a base64url-encoded RFC2822 message.
- **Binding surprise:** the connection worked (email actually sent, no error logged) even though its status read `not_added` and a `proposeIntegration` binding step was never completed. Don't assume email is broken just because status looks unbound — check the server logs for an actual send failure before chasing binding.

**How to apply:** in a neutral flow (e.g. forgot-password), wrap the send in try/catch, log failures with `logger.error`, and still return the neutral success — never reveal whether an email was sent.
