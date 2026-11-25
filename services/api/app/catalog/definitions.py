"""Bootstrap collection metadata; the API reads the persisted catalog."""
COLLECTIONS = [
    dict(id='ielts', name='雅思', english_name='IELTS', subtitle='语言与世界',
         description='连接词族、话题与搭配，为阅读理解和准确表达建立联系。', themes=['环境与社会', '词根与词族', '表达与搭配']),
    dict(id='toefl', name='托福', english_name='TOEFL', subtitle='探索与学术',
         description='在学术段落与过程图中理解概念，读懂因果、对比和论证。', themes=['地球科学', '学术词族', '讲座与阅读']),
    dict(id='cs', name='计算机英语', english_name='Computer Science', subtitle='代码与思考',
         description='把术语放进文档、流程与代码，理解专业含义和使用边界。', themes=['网络与系统', '数据与算法', '工程与文档']),
]
