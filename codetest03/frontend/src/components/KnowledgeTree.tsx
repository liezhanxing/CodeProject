"use client";

import { useState } from "react";
import { ChevronRight, ChevronDown, BookOpen } from "lucide-react";

interface KnowledgeNode {
  id: string;
  name: string;
  description: string | null;
  grade_level: string | null;
  children: KnowledgeNode[];
  mastery_score?: number;
}

interface KnowledgeTreeProps {
  tree: KnowledgeNode[];
  masteryMap?: Record<string, number>;
  onNodeClick?: (node: KnowledgeNode) => void;
}

const MASTERY_COLOR = (score: number): string => {
  if (score >= 0.95) return "bg-green-500";
  if (score >= 0.8) return "bg-green-400";
  if (score >= 0.5) return "bg-yellow-400";
  if (score >= 0.2) return "bg-orange-400";
  return "bg-red-400";
};

function TreeNode({
  node,
  depth = 0,
  masteryMap,
  onNodeClick,
}: {
  node: KnowledgeNode;
  depth?: number;
  masteryMap?: Record<string, number>;
  onNodeClick?: (node: KnowledgeNode) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 1);
  const mastery = masteryMap?.[node.id] ?? 0;
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div>
      <div
        className={`flex items-center gap-2 py-2 px-2 rounded-lg hover:bg-gray-50 cursor-pointer ${
          depth === 0 ? "font-semibold text-gray-900" : "text-gray-700"
        }`}
        style={{ paddingLeft: `${depth * 20 + 8}px` }}
        onClick={() => {
          if (hasChildren) setExpanded(!expanded);
          onNodeClick?.(node);
        }}
      >
        {hasChildren ? (
          expanded ? (
            <ChevronDown size={16} className="text-gray-400 flex-shrink-0" />
          ) : (
            <ChevronRight size={16} className="text-gray-400 flex-shrink-0" />
          )
        ) : (
          <BookOpen size={14} className="text-gray-400 flex-shrink-0" />
        )}

        <span className="flex-1">{node.name}</span>

        {mastery > 0 && (
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="w-16 bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full ${MASTERY_COLOR(mastery)}`}
                style={{ width: `${mastery * 100}%` }}
              />
            </div>
            <span className="text-xs text-gray-500 w-10 text-right">
              {Math.round(mastery * 100)}%
            </span>
          </div>
        )}
      </div>

      {expanded && hasChildren && (
        <div>
          {node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              masteryMap={masteryMap}
              onNodeClick={onNodeClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function KnowledgeTree({ tree, masteryMap, onNodeClick }: KnowledgeTreeProps) {
  if (tree.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400">
        暂无知识点数据
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {tree.map((node) => (
        <TreeNode
          key={node.id}
          node={node}
          masteryMap={masteryMap}
          onNodeClick={onNodeClick}
        />
      ))}
    </div>
  );
}
