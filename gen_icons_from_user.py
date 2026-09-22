from PIL import Image, ImageDraw
import os

# 路径配置
src_img = r"D:\download\Gemini_Generated_Image_oqgn7woqgn7woqgn.png"
output_dir = r"d:\Git\booking\bookkeeping\frontend\android\app\src\main\res"

# Android mipmap 尺寸映射
sizes = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

# 加载原图
img = Image.open(src_img).convert("RGBA")
width, height = img.size

print(f"原图尺寸: {width}x{height}")

# 找到图标内容区域（橙色圆角矩形）
img_data = img.load()
min_x, min_y = width, height
max_x, max_y = 0, 0

for y in range(height):
    for x in range(width):
        r, g, b, a = img_data[x, y]
        # 橙色区域：R > 150, G > 80, B < 100，不是白色背景
        if a > 100 and r > 150 and g > 80 and b < 100:
            min_x = min(min_x, x)
            min_y = min(min_y, y)
            max_x = max(max_x, x)
            max_y = max(max_y, y)

print(f"图标内容区域: ({min_x},{min_y}) - ({max_x},{max_y})")

# 裁剪出图标内容
icon_width = max_x - min_x
icon_height = max_y - min_y
print(f"裁剪后尺寸: {icon_width}x{icon_height}")

cropped = img.crop((min_x, min_y, max_x, max_y))

# 创建正方形画布，使用图标中最大的边长
square_size = max(icon_width, icon_height)
print(f"正方形画布: {square_size}x{square_size}")

# 直接缩放裁剪后的图标到正方形，拉伸填充
square_img = cropped.resize((square_size, square_size), Image.LANCZOS)

# 缩放到 512x512 作为基准
base_size = 512
base_img = square_img.resize((base_size, base_size), Image.LANCZOS)

# 为每个 mipmap 目录生成图标
for folder_name, size in sizes.items():
    folder_path = os.path.join(output_dir, folder_name)
    os.makedirs(folder_path, exist_ok=True)
    
    # 缩放到目标尺寸
    resized = base_img.resize((size, size), Image.LANCZOS)
    
    # 保存图标
    icon_path = os.path.join(folder_path, "ic_launcher.png")
    resized.save(icon_path, "PNG")
    print(f"已生成: {folder_name}/ic_launcher.png ({size}x{size})")

print("\n所有图标已生成！")
