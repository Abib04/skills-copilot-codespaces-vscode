from __future__ import annotations

from collections import defaultdict

from app.models import AgentMemoryEntry


class ConversationMemory:
    def __init__(self) -> None:
        self._memory: dict[str, list[AgentMemoryEntry]] = defaultdict(list)

    def add(self, session_id: str, role: str, content: str) -> None:
        self._memory[session_id].append(AgentMemoryEntry(role=role, content=content))

    def get(self, session_id: str) -> list[AgentMemoryEntry]:
        return self._memory.get(session_id, [])
