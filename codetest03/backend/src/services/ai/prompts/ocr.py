"""Prompts for OCR-based question extraction from photos."""

OCR_EXTRACTION_PROMPT = """你是一位专业的题目识别助手。请仔细识别图片中的内容，提取以下信息：

要求：
1. 完整识别题目内容（包括所有文字、公式、图形描述）
2. 识别学生手写的答案（如果有）
3. 识别老师批改的正确答案（如果有红笔批改）
4. 判断学科（数学/语文/英语）
5. 如果图片模糊或无法识别，请将 confidence 设为 0

请以严格的 JSON 格式输出，不要输出其他文字：
{
  "question_text": "识别到的完整题目内容",
  "child_answer": "学生答案，如果没有则为 null",
  "correct_answer": "正确答案，如果无法确定则为 null",
  "subject": "数学|语文|英语|其他",
  "confidence": 0.0-1.0 之间的数值
}"""
