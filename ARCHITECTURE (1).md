# Architecture

## Overview
```mermaid
flowchart LR
  Web[Web chat] --> Chat["/api/chat (Genie agent)"]
  Web --> API["/api/commerce/:action"]
  MCP[MCP clients] --> Server["/mcp"]
  Chat --> Actions[lib/actions.ts]
  API --> Actions
  Server --> Actions
  Actions --> Commerce[lib/commerce.ts]
  Commerce --> Guard[lib/guard.ts]
  Commerce --> DB[(Neon Postgres)]
  Chat --> LLM[Gemini]
```
One rule set, three doors. Web, chat and MCP all call the same actions, so no door can skip a safety check.

## Files
| File | Job |
|---|---|
| `lib/guard.ts` | Pure rules: allergen, diet, opening hours, travel time, order status |
| `lib/commerce.ts` | Search, menu, cart, preview, place, track, cancel |
| `lib/actions.ts` | Name, description and input schema of each action |
| `lib/agent.ts` | LLM tool loop |
| `lib/auth.ts` | Password hashing and bearer tokens |
| `app/mcp/route.ts` | Stateless Streamable HTTP MCP server with output schemas |
| `scripts/` | Create tables, seed data, run evals |

## Data
`users`, `sessions`, `restaurants`, `dishes`, `cart_items`, `confirmations`, `orders`. Passwords use scrypt. Only a hash of each token is stored.

## How an order works
1. Search returns only open restaurants and dishes safe for this user.
2. `add_to_cart` checks allergen, diet, opening hours and one restaurant per cart.
3. `preview_order` returns the bill and a confirmation id that lasts 5 minutes.
4. `place_order` runs in one transaction: it marks the id used, checks every rule again, and compares the cart with the preview. Any failure rolls back.

Order status is not stored. It is calculated from the time since the order was placed.

## The agent
- At most 8 LLM steps per message; recent turns only are sent.
- It has no `place_order` tool. The user's Confirm button places the order.
- `add_restriction` lets something said in chat make the rules stricter, never looser.
- Code asks the clarifying question for a vague first message.
- Rate limit and server errors from the LLM are retried.

## Decisions and trade-offs
- **Safety in code, not in the prompt.** A model can be talked out of a prompt, not out of a server check.
- **Injection:** restaurant descriptions are never selected for tools. Dish and restaurant names do reach the model, but it cannot bypass server checks or place orders in chat.
- **Plain `fetch` instead of the Vercel AI SDK.** The tool loop is short, visible and works with any OpenAI-compatible model.
- **Stateless MCP.** It suits serverless hosting: every request carries its own token.
- **ETA** uses straight-line distance at 20 km/h, not road routes.

## Known limits
- MCP clients do get `place_order`. A preview is required, but the server cannot prove the user said yes.
- Chat history and chat-only restrictions are held by the browser. Profile diet and allergens are always enforced on the server.
- Going over the default budget is flagged, not blocked. Above ₹2,000 needs a second confirmation.
- No rate limit on the APIs.
- Eval does not yet record tool calls, latency or cost.
