import logging

logger = logging.getLogger(__name__)

ALLOWED_TRANSITIONS = {
    "pending": ["assigned", "cancelled"],
    "assigned": ["on_the_way", "pending"],
    "on_the_way": ["arrived", "pending"],
    "arrived": ["collecting"],
    "collecting": ["invoice_submitted"],
    "invoice_submitted": ["invoice_approved"],
    "invoice_approved": ["completed"],
    "completed": [],
    "cancelled": [],
}

REJECTABLE_STATES = ["assigned"]


def is_valid_transition(current_status, new_status):
    """Check if transition is allowed."""
    allowed = ALLOWED_TRANSITIONS.get(current_status, [])
    return new_status in allowed


def get_allowed_actions(status):
    """Get list of allowed next actions based on current status."""
    return ALLOWED_TRANSITIONS.get(status, [])


def can_reject(status):
    """Check if order can be rejected from current status."""
    return status in REJECTABLE_STATES


def validate_coordinates(latitude, longitude, raise_error=True):
    """Validate coordinates are present and valid."""
    if latitude is None or longitude is None:
        if raise_error:
            raise ValueError("Coordinates are required")
        return False

    try:
        lat = float(latitude)
        lng = float(longitude)
        if not (-90 <= lat <= 90) or not (-180 <= lng <= 180):
            if raise_error:
                raise ValueError("Invalid coordinate values")
            return False
    except (TypeError, ValueError):
        if raise_error:
            raise ValueError("Invalid coordinate format")
        return False

    return True
