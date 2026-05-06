from pydantic import BaseModel


class LoginRequest(BaseModel):
    family_name: str
    password: str
