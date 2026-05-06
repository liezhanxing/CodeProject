"""Seed script: creates default subjects and math knowledge points.

Usage:
    python -m src.seed
"""

import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import async_session
from src.models.subject import Subject
from src.models.knowledge_point import KnowledgePoint


DEFAULT_SUBJECTS = [
    {"name": "数学", "icon": "📐", "grade_range": "小学-高中", "description": "算术、代数、几何、统计"},
    {"name": "语文", "icon": "📖", "grade_range": "小学-高中", "description": "识字、阅读、写作、古文"},
    {"name": "英语", "icon": "🔤", "grade_range": "小学-高中", "description": "词汇、语法、阅读、写作"},
    {"name": "科学", "icon": "🔬", "grade_range": "小学", "description": "自然科学入门"},
]

# Default math knowledge point hierarchy (elementary)
MATH_KNOWLEDGE_TREE = [
    {
        "name": "算术基础",
        "children": [
            {"name": "加法"},
            {"name": "减法"},
            {"name": "乘法"},
            {"name": "除法"},
            {"name": "混合运算"},
        ],
    },
    {
        "name": "分数与小数",
        "children": [
            {"name": "分数认识"},
            {"name": "分数加减"},
            {"name": "小数认识"},
            {"name": "小数运算"},
        ],
    },
    {
        "name": "几何初步",
        "children": [
            {"name": "平面图形"},
            {"name": "周长计算"},
            {"name": "面积计算"},
        ],
    },
    {
        "name": "应用题",
        "children": [
            {"name": "行程问题"},
            {"name": "工程问题"},
            {"name": "年龄问题"},
        ],
    },
]


async def seed():
    async with async_session() as db:
        # Create subjects
        for data in DEFAULT_SUBJECTS:
            existing = await db.execute(select(Subject).where(Subject.name == data["name"]))
            if existing.scalar_one_or_none():
                print(f"  已存在: {data['name']}")
                continue
            subject = Subject(**data)
            db.add(subject)
            await db.flush()
            print(f"  已创建: {data['name']} {data['icon']}")

        # Create math knowledge points
        math_result = await db.execute(select(Subject).where(Subject.name == "数学"))
        math_subject = math_result.scalar_one_or_none()
        if math_subject:
            existing_kp = await db.execute(
                select(KnowledgePoint).where(KnowledgePoint.subject_id == math_subject.id)
            )
            if not existing_kp.scalars().first():
                for category in MATH_KNOWLEDGE_TREE:
                    parent = KnowledgePoint(
                        subject_id=math_subject.id,
                        name=category["name"],
                        grade_level="小学",
                    )
                    db.add(parent)
                    await db.flush()
                    print(f"    知识点: {category['name']}")

                    for child in category.get("children", []):
                        kp = KnowledgePoint(
                            subject_id=math_subject.id,
                            parent_id=parent.id,
                            name=child["name"],
                            grade_level="小学",
                        )
                        db.add(kp)
                        await db.flush()
                        print(f"      └─ {child['name']}")

        await db.commit()
    print("种子数据已插入完成！")


if __name__ == "__main__":
    print("初始化种子数据...")
    asyncio.run(seed())
