from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from app.models import ToolResult


class Tool(ABC):
    name: str
    description: str

    @abstractmethod
    def run(self, **kwargs: Any) -> ToolResult:
        raise NotImplementedError
