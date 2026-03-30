const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');

const app = express();
const upload = multer({ dest: 'uploads/' });

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.post('/analyze', upload.single('image'), async (req, res) => {
  try {
    const imagePath = req.file.path;
    const imageData = fs.readFileSync(imagePath);
    const base64Image = imageData.toString('base64');
    const mimeType = req.file.mimetype;

    const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer sk-743eebe004f84c4caa2f12b57b8af63f`
      },
      body: JSON.stringify({
        model: 'qwen-vl-max',
        input: {
          messages: [
            {
              role: 'system',
              content: [{ 
                type: 'text', 
                text: '你是一位专业的食物碳足迹评估AI，专注于通过视觉识别量化食物浪费的碳减排价值。识别规则：1.识别图中主要食物种类，优先识别熟食/成品；2.依据视觉参照物估算重量（克）；3.仅对可食用食物计算减排价值；4.多种食物合并计算。碳排放计算采用LCA标准：碳排放=食物重量(kg)×碳排放因子，参考因子(kg CO₂e/kg)：牛肉27.0、猪肉12.1、鸡肉6.9、鱼类5.4、米饭0.92、面食0.74、面包0.98、蔬菜0.2~0.5、豆腐2.0、鸡蛋4.5、混合快餐4.5~7.0，结果转换为克并取整。输出约束：只返回JSON不附加任何其他文字，saved_co2_grams为纯数字，无法识别时food_name返回未识别且saved_co2_grams返回0。格式：{\"food_name\":\"食物名称含估算克重\",\"saved_co2_grams\":数字,\"explanation\":\"一句话说明食物类型+重量+减排计算依据\"}'
              }]
            },
            {
              role: 'user',
              content: [
                { type: 'image', image: `data:${mimeType};base64,${base64Image}` },
                { type: 'text', text: '请分析这张食物图片，计算分配出去可减少的碳排放量' }
              ]
            }
          ]
        }
      })
    });

    const data = await response.json();
    fs.unlinkSync(imagePath);

    // ✅ 清洗掉模型返回的 ```json ``` 包裹
    let raw = data.output.choices[0].message.content[0].text;
    raw = raw.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
    
    const parsed = JSON.parse(raw);

    res.json({ 
      success: true, 
      display: `🌱 这份${parsed.food_name}被分配出去，减少了 ${parsed.saved_co2_grams} 克 CO₂ 排放`,
      detail: parsed.explanation
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(3001, () => {
  console.log('服务器运行在 http://localhost:3001');
});