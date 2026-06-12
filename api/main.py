import io
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from db import init_db
from endpoints.feeling_lucky import router as feeling_lucky_router
from endpoints.recommendations import router as recommendations_router
from endpoints.token import router as token_router
from endpoints.charts import router as charts_router
from endpoints.user import router as user_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    await init_db()
    yield


app = FastAPI(redirect_slashes=False, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(feeling_lucky_router)
app.include_router(recommendations_router)
app.include_router(token_router)
app.include_router(charts_router)
app.include_router(user_router)


@app.get("/og-image.png")
def og_image():
    """Generate and return the OG preview image as PNG."""
    from PIL import Image, ImageDraw, ImageFont
    import os

    W, H = 1200, 630
    img = Image.new("RGB", (W, H), (0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Subtle dot grid
    for y in range(0, H, 40):
        for x in range(0, W, 40):
            draw.ellipse([x - 1, y - 1, x + 1, y + 1], fill=(255, 255, 255, 15))

    # Green radial gradient overlay (approximate with circles)
    for r in range(300, 0, -10):
        alpha = max(0, int(20 * (1 - r / 300)))
        draw.ellipse([W // 2 - r, H // 2 - r, W // 2 + r, H // 2 + r],
                     fill=(34, 197, 94, alpha) if alpha > 0 else None)

    # Try to load a font, fall back to default
    try:
        font_bold = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 72)
        font_regular = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 28)
        font_small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    except Exception:
        font_bold = ImageFont.load_default()
        font_regular = font_bold
        font_small = font_bold

    # Music note icon area
    note_y = 160
    draw.text((W // 2, note_y), "♪", font=font_bold, fill=(255, 255, 255, 200), anchor="mm")

    # Title
    draw.text((W // 2, 290), "Music Space", font=font_bold, fill=(255, 255, 255), anchor="mm")

    # Subtitle
    draw.text((W // 2, 370), "Real-time music discovery", font=font_regular, fill=(107, 114, 128), anchor="mm")

    # Powered by line
    draw.text((W // 2, 440), "Spotify  ·  Last.fm  ·  Deezer  ·  Discogs",
              font=font_small, fill=(34, 197, 94), anchor="mm")

    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    buf.seek(0)
    return Response(content=buf.read(), media_type="image/png",
                    headers={"Cache-Control": "public, max-age=86400"})
