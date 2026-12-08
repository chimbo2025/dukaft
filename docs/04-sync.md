# Sync (outline)

**Starts when** the backend stores the records. Expand this file then.

## Requirements

- Both directions: phones send records and receive changes
- Sending the same record twice creates it once
- Runs while the app is open, without relying on background sync
- Shows what is waiting and what was rejected, with the reason
- The server notes when each record arrived and when each phone last synced

## Decide first

- What happens when two devices record repayments that together exceed a balance
- Which edits to shops and customers win when two devices change them
