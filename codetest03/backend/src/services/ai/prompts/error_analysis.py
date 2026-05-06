"""Prompts for LLM-based error analysis and explanation."""

ERROR_CLASSIFICATION_PROMPT = """你是一位经验丰富的{grade_level}{subject}教师。请分析以下孩子的错题：

【原题】
{question_content}

【孩子的答案】
{child_answer}

【正确答案】
{correct_answer}

【相关知识点】
{knowledge_points}

请分析：
1. 错误类型（概念理解错误/计算错误/粗心/审题不清/方法错误/时间不够）
2. 孩子具体哪个知识点理解有误
3. 用孩子能理解的语言解释为什么错了
4. 给出解题思路和关键步骤

用JSON格式回答，只输出JSON，不要其他文字：
{{
  "error_type": "概念理解错误|计算错误|粗心|审题不清|方法错误|时间不够",
  "misconception": "具体哪个知识点理解有误",
  "explanation_for_child": "用孩子能理解的语言解释为什么错了，200字以内",
  "key_steps": ["步骤1", "步骤2", "步骤3"],
  "weak_knowledge_points": ["薄弱知识点1", "薄弱知识点2"],
  "hint_for_next_time": "下次遇到类似题目的解题提示"
}}"""

SIMILAR_QUESTION_PROMPT = """你是一位{grade_level}{subject}教师。请根据以下错题，生成{count}道相似但不同的练习题：

【原题】
{question_content}

【考察知识点】
{knowledge_points}

【孩子的错误原因】
{error_analysis}

要求：
1. 题目与原题考察相同知识点，但具体数字/情境不同
2. 难度略低于原题（帮助孩子重建信心）
3. 每道题附带完整答案和解题步骤
4. 使用孩子熟悉的生活场景

输出JSON数组，每题包含：
{{"content": "题目内容", "answer": "答案", "explanation": "解题步骤", "difficulty": 1-5}}"""

EXPLANATION_PROMPT = """你是一位耐心的{grade_level}{subject}教师。请为以下错题写一份适合孩子看的详细解释：

【原题】
{question_content}

【孩子的答案】
{child_answer}

【正确答案】
{correct_answer}

请用以下格式解释：
1. 先肯定孩子做对的部分（如果有）
2. 指出出错的地方
3. 用生活化的例子说明正确做法
4. 给出完整的解题步骤
5. 最后给一句鼓励的话

200-400字，语言亲切易懂。"""
