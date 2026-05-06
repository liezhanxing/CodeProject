"use client";

import { ReactNode, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, AlertCircle, MessageSquare, BarChart3, ArrowLeft, Menu, X, House, Library } from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

export default function SpaceLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const spaceId = pathname?.split("/")[2] || "";
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems: NavItem[] = [
    { href: `/spaces/${spaceId}/subjects`, label: "学科学习", icon: <BookOpen size={20} /> },
    { href: `/spaces/${spaceId}/error-book`, label: "错题本", icon: <AlertCircle size={20} /> },
    { href: `/spaces/${spaceId}/questions`, label: "题库管理", icon: <Library size={20} /> },
    { href: `/spaces/${spaceId}/chat`, label: "AI导师", icon: <MessageSquare size={20} /> },
    { href: `/spaces/${spaceId}/progress`, label: "学习进度", icon: <BarChart3 size={20} /> },
  ];

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Mobile top bar */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4 z-40">
        <button onClick={() => setSidebarOpen(true)} className="p-1">
          <Menu size={24} className="text-gray-700" />
        </button>
        <span className="text-sm font-medium text-gray-700">学习空间</span>
        <div className="w-6" />
      </header>

      {/* Mobile backdrop overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={closeSidebar} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 flex flex-col
        transform transition-transform duration-200 ease-in-out
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0
      `}>
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <Link href="/spaces" className="flex items-center gap-2 text-gray-600 hover:text-gray-900" onClick={closeSidebar}>
            <ArrowLeft size={16} />
            <span className="text-sm">返回空间列表</span>
          </Link>
          <button className="md:hidden p-1" onClick={closeSidebar}>
            <X size={18} className="text-gray-500" />
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {/* Parent dashboard link */}
          <Link
            href="/parent-dashboard"
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
            onClick={closeSidebar}
          >
            <House size={20} />
            家长看板
          </Link>

          {navItems.map((item) => {
            const isActive = pathname?.startsWith(item.href.split("/").slice(0, 4).join("/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-50 text-blue-700"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
                onClick={closeSidebar}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-4 md:p-8 pt-20 md:pt-8">{children}</main>
    </div>
  );
}
