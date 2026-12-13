from pathlib import Path
import sys


function_root = Path(__file__).resolve().parents[1]
backend_root = next(
    (
        candidate
        for candidate in (function_root, function_root.parent)
        if (candidate / "backend" / "main.py").is_file()
    ),
    None,
)
if backend_root is None:
    raise ModuleNotFoundError("Could not locate backend/main.py for the EV Share API function.")

sys.path.insert(0, str(backend_root))
from backend.main import app
