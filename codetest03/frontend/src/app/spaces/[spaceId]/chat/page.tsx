"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams } from "next/navigation";

interface Message {
  id?: string;
  role: "child" | "tutor" | "system";
  content: string;
  created_at?: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";
const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "";

export default function ChatPage() {
  const params = useParams();
  const spaceId = params.spaceId as string;
  const childId = localStorage.getItem("child_id") || "";

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [connected, setConnected] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize chat session and connect WebSocket
  useEffect(() => {
    if (!childId) return;

    const token = localStorage.getItem("token");

    // Create session first, then connect WebSocket and load history
    fetch(`${API_URL}/api/v1/chat/?child_id=${childId}&agent_type=direct_llm`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        const sid = data.session_id;
        setSessionId(sid);

        // Connect WebSocket with real session ID
        const ws = new WebSocket(`${WS_URL}/api/v1/chat/ws/${sid}`);

        ws.onopen = () => {
          setConnected(true);
        };

        ws.onclose = () => {
          setConnected(false);
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "tutor_message") {
              setIsThinking(false);
              setMessages((prev) => [...prev, { role: "tutor", content: data.content }]);
            } else if (data.type === "thinking") {
              setIsThinking(true);
            } else if (data.type === "user_message") {
              setIsThinking(false);
            }
          } catch {
            setIsThinking(false);
            setMessages((prev) => [...prev, { role: "tutor", content: event.data }]);
          }
        };

        wsRef.current = ws;

        // Load history
        return fetch(`${API_URL}/api/v1/chat/${sid}/messages`, {
          headers: { Authorization: `Bearer ${token}` },
        }).then((r) => r.json());
      })
      .then((history: Message[]) => {
        setMessages(history || []);
      })
      .catch(() => {});

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [childId]);

  const sendMessage = useCallback(() => {
    if (!input.trim() || isThinking) return;

    const userMessage: Message = { role: "child", content: input.trim() };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsThinking(true);

    // Send via WebSocket if connected
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ content: input.trim() }));
    } else {
      // Fallback: HTTP POST
      const token = localStorage.getItem("token");
      if (sessionId) {
        fetch(
          `${API_URL}/api/v1/chat/${sessionId}/message?content=${encodeURIComponent(input.trim())}`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          }
        )
          .then((r) => r.json())
          .then((data) => {
            setIsThinking(false);
            setMessages((prev) => [
              ...prev,
              { role: "tutor", content: data.response || "无法获取回复" },
            ]);
          })
          .catch(() => {
            setIsThinking(false);
            setMessages((prev) => [
              ...prev,
              { role: "system", content: "网络错误，请重试" },
            ]);
          });
      }
    }
  }, [input, isThinking, sessionId]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-900">AI导师</h1>
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${connected ? "bg-green-500" : "bg-gray-300"}`} />
          <span className="text-xs text-gray-500">
            {connected ? "已连接" : "连接中..."}
          </span>
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 bg-white rounded-xl shadow overflow-hidden flex flex-col">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && !isThinking && (
            <div className="text-center text-gray-400 mt-20">
              <p className="text-lg">👋 你好！我是AI辅导老师</p>
              <p className="text-sm mt-2">有什么学习问题都可以问我哦</p>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "child" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[70%] rounded-2xl px-4 py-2.5 text-sm ${
                  msg.role === "child"
                    ? "bg-blue-600 text-white rounded-br-none"
                    : msg.role === "system"
                      ? "bg-gray-200 text-gray-500 rounded-bl-none"
                      : "bg-gray-100 text-gray-900 rounded-bl-none whitespace-pre-wrap"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-2xl rounded-bl-none px-4 py-2.5">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="border-t border-gray-200 p-4 flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="输入你的问题..."
            disabled={isThinking}
            className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
          />
          <button
            onClick={sendMessage}
            disabled={isThinking || !input.trim()}
            className="bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
          >
            发送
          </button>
        </div>
      </div>
    </div>
  );
}
