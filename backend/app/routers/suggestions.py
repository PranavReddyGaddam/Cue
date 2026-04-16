from __future__ import annotations

from fastapi import APIRouter

from app.models.schemas import SuggestionItem

router = APIRouter(prefix="/api", tags=["suggestions"])

_SUGGESTIONS: list[SuggestionItem] = [
    SuggestionItem(
        id="s1",
        label="Horror drone",
        genre="Horror",
        prompt="Low, tense sub-bass drone with distant metallic resonance, like an abandoned hospital at night",
    ),
    SuggestionItem(
        id="s2",
        label="Rain on window",
        genre="Weather",
        prompt="Soft steady rain against a glass window with occasional distant thunder rumble",
    ),
    SuggestionItem(
        id="s3",
        label="Sci-fi door",
        genre="Sci‑Fi",
        prompt="Futuristic airlock hiss and hydraulic seal with sterile corridor ambience",
    ),
    SuggestionItem(
        id="s4",
        label="Forest morning",
        genre="Nature",
        prompt="Early morning forest with birds, light wind in leaves, and a nearby brook",
    ),
    SuggestionItem(
        id="s5",
        label="Medieval market",
        genre="Fantasy",
        prompt="Busy medieval marketplace with chatter, cart wheels, blacksmith strikes in the distance",
    ),
    SuggestionItem(
        id="s6",
        label="Factory floor",
        genre="Industrial",
        prompt="Rhythmic industrial machinery, conveyor belts, and steam releases in a large factory",
    ),
    SuggestionItem(
        id="s7",
        label="City night",
        genre="Urban",
        prompt="Urban night ambience with traffic hum, occasional sirens far away, and footsteps",
    ),
    SuggestionItem(
        id="s8",
        label="Cafe interior",
        genre="Interior",
        prompt="Cozy coffee shop interior with espresso machine, quiet conversations, and clinking cups",
    ),
    SuggestionItem(
        id="s9",
        label="Wind storm",
        genre="Weather",
        prompt="Intense wind howling around building corners with debris rattling",
    ),
    SuggestionItem(
        id="s10",
        label="Spaceship hum",
        genre="Sci‑Fi",
        prompt="Deep spaceship engine room hum with subtle electrical arcing and ventilation",
    ),
    SuggestionItem(
        id="s11",
        label="Cave drips",
        genre="Nature",
        prompt="Limestone cave with water drips, distant underground stream, and airy reverb",
    ),
    SuggestionItem(
        id="s12",
        label="Clock tower",
        genre="Fantasy",
        prompt="Ancient stone clock tower with heavy gears, rope tension, and distant bell toll",
    ),
]


@router.get("/suggestions", response_model=list[SuggestionItem])
def suggestions() -> list[SuggestionItem]:
    return _SUGGESTIONS
