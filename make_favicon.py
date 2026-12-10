# -*- coding: utf-8 -*-
"""
Генерация иконок сайта «Заборы-Ворота 161».

Рисунок совпадает с favicon.svg: тёмно-зелёный квадрат #1E3F32,
четыре светлых штакетника с острыми верхушками и два оранжевых лагеса #D96B27.

Запуск из корня проекта:
    python make_favicon.py

На выходе:
    favicon.ico           16 / 24 / 32 / 48 px, с прозрачностью
    apple-touch-icon.png  180x180 px, без прозрачности (требование iOS)

Зависимости: Pillow (pip install pillow).
"""

from PIL import Image, ImageDraw

# --- Палитра сайта (токены из assets/css/style.css) -------------------------
DARK = (30, 63, 50, 255)        # --c-dark  #1E3F32
MINT = (232, 241, 236, 255)     # --c-mint  #E8F1EC
CTA = (217, 107, 39, 255)       # --c-cta   #D96B27

WORK = 1024          # рабочий холст: рисуем с 16-кратным запасом и сглаживаем
RADIUS = 0.16        # скругление уголка иконки (в долях стороны)


def picket_path(x, width, tip_y, shoulder_y, bottom_y):
    """Пятиугольник-штакетник с острой верхушкой."""
    return [
        (x, shoulder_y),
        (x + width / 2.0, tip_y),
        (x + width, shoulder_y),
        (x + width, bottom_y),
        (x, bottom_y),
    ]


def draw_icon(size, background=True):
    """Иконка в разрешении `size`. background=False — только забор без подложки."""
    scale = size / 64.0  # геометрия задана в системе координат favicon.svg (64x64)
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    if background:
        draw.rounded_rectangle(
            [0, 0, size - 1, size - 1],
            radius=size * RADIUS,
            fill=DARK,
        )

    if background:
        # Четыре штакетника: x = 10, 22, 34, 46, ширина 8, зазор 4.
        for x in (10, 22, 34, 46):
            draw.polygon(
                picket_path(x * scale, 8 * scale, 16 * scale, 22 * scale, 50 * scale),
                fill=MINT,
            )
        # Два горизонтальных лагеса поверх штакетников.
        for y in (27, 39):
            draw.rounded_rectangle(
                [8 * scale, y * scale, 56 * scale, (y + 4) * scale],
                radius=1.6 * scale,
                fill=CTA,
            )

    return img


def smooth(img, target):
    """Рисуем на большом холсте и уменьшаем — края остаются чистыми."""
    if target >= WORK:
        return img
    return img.resize((target, target), Image.LANCZOS)


def main():
    # 1. favicon.ico: набор ходовых размеров, уголки прозрачные.
    base = draw_icon(WORK)
    base.save(
        "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48)],
    )

    # 2. apple-touch-icon.png: 180x180 без прозрачности — iOS сама вырежет
    #    скругление, а прозрачные углы на части устройств становятся чёрными.
    apple = Image.new("RGB", (WORK, WORK), DARK[:3])
    apple.paste(base, (0, 0), base)
    apple.resize((180, 180), Image.LANCZOS).save(
        "apple-touch-icon.png", format="PNG", optimize=True
    )

    print("Готово: favicon.ico, apple-touch-icon.png")


if __name__ == "__main__":
    main()
