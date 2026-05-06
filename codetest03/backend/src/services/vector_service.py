from uuid import UUID

import chromadb

from src.config import settings


class VectorService:
    """ChromaDB wrapper for semantic search over knowledge points and questions."""

    def __init__(self):
        self.client = chromadb.HttpClient(host=settings.chroma_host, port=settings.chroma_port)
        self.collections: dict[str, chromadb.Collection] = {}

    def get_or_create_collection(self, name: str) -> chromadb.Collection:
        if name not in self.collections:
            self.collections[name] = self.client.get_or_create_collection(name=name)
        return self.collections[name]

    async def add(self, collection: str, id: str, text: str, metadata: dict | None = None):
        col = self.get_or_create_collection(collection)
        col.add(documents=[text], ids=[id], metadatas=[metadata or {}])

    async def query(self, collection: str, query_text: str, n_results: int = 5, filter_metadata: dict | None = None) -> list:
        col = self.get_or_create_collection(collection)
        where = filter_metadata if filter_metadata else None
        results = col.query(query_texts=[query_text], n_results=n_results, where=where)
        return results.get("documents", [[]])[0]


vector_service = VectorService()
