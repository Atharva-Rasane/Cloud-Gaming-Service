import os
import time
import asyncio
import logging
from typing import Literal, Dict

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from Xlib import X, XK, display
from Xlib.ext import xtest

# -----------------------------
# X11 injector
# -----------------------------

class X11Injector:
    def __init__(self, display_name: str | None = None):
        self.display_name = display_name or os.environ.get("DISPLAY", ":99")
        self.disp = display.Display(self.display_name)
        self._keycode_cache: Dict[str, int] = {}

    def _keysym_to_keycode(self, name: str) -> int | None:
        if name in self._keycode_cache:
            return self._keycode_cache[name]
        sym = XK.string_to_keysym(name)
        if sym == 0:
            return None
        kc = self.disp.keysym_to_keycode(sym)
        if kc == 0:
            return None
        self._keycode_cache[name] = kc
        return kc

    def key_event(self, event_type: Literal["down", "up"], keysym_name: str) -> bool:
        kc = self._keysym_to_keycode(keysym_name)
        if not kc:
            return False
        xtest.fake_input(
            self.disp,
            X.KeyPress if event_type == "down" else X.KeyRelease,
            kc,
        )
        self.disp.flush()
        return True


injector = X11Injector()

# -----------------------------
# FastAPI app + CORS
# -----------------------------

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten later if needed
    allow_methods=["*"],
    allow_headers=["*"],
)

# Map DOM KeyboardEvent.code -> X11 keysym
DOM_TO_KEYSYM: Dict[str, str] = {
    # arrows
    "ArrowUp": "Up",
    "ArrowDown": "Down",
    "ArrowLeft": "Left",
    "ArrowRight": "Right",
    # control keys
    "Space": "space",
    "Enter": "Return",
    "Escape": "Escape",
    "ShiftLeft": "Shift_L",
    "ShiftRight": "Shift_R",
    "ControlLeft": "Control_L",
    "ControlRight": "Control_R",
    "AltLeft": "Alt_L",
    "AltRight": "Alt_R",
    # WASD & common letters
    "KeyW": "w",
    "KeyA": "a",
    "KeyS": "s",
    "KeyD": "d",
    "KeyQ": "q",
    "KeyE": "e",
    "KeyZ": "z",
    "KeyX": "x",
    "KeyC": "c",
    "KeyF": "f",
    "KeyY": "y",
    "KeyG": "g",
    "KeyH": "h",
    "KeyJ": "j",
    "KeyK": "k",
    "KeyL": "l",
    # numbers row
    "Digit1": "1",
    "Digit2": "2",
    "Digit3": "3",
    "Digit4": "4",
    "Digit5": "5",
    "Digit6": "6",
    "Digit7": "7",
    "Digit8": "8",
    "Digit9": "9",
    "Digit0": "0",
}


class KeyEvent(BaseModel):
    type: Literal["down", "up"]
    code: str  # DOM KeyboardEvent.code


# -----------------------------
# Idle timeout state
# -----------------------------

IDLE_TIMEOUT = int(os.environ.get("IDLE_TIMEOUT_SEC", "300"))  # 5 minutes
LAST_ACTIVITY = time.time()


def touch_activity():
    global LAST_ACTIVITY
    LAST_ACTIVITY = time.time()


# -----------------------------
# Endpoints
# -----------------------------

@app.post("/input")
def post_input(ev: KeyEvent):
    touch_activity()
    keysym = DOM_TO_KEYSYM.get(ev.code)
    if not keysym:
        return {"ok": False, "reason": f"unknown code {ev.code}"}
    ok = injector.key_event(ev.type, keysym)
    return {"ok": ok}


@app.get("/health")
def health():
    """
    Simple health endpoint, still exposes idle_seconds for debugging.
    """
    return {"ok": True, "idle_seconds": time.time() - LAST_ACTIVITY}


@app.get("/idleTime")
def idle_time():
    """
    Endpoint for the idle-reaper:
    returns how long (in seconds) since the last user activity,
    plus the configured timeout.
    """
    idle = time.time() - LAST_ACTIVITY
    return {
        "idle_time_sec": idle,
        "timeout_sec": IDLE_TIMEOUT,
    }
