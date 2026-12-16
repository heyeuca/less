from . import handlers


def dispatch(action, job):
    handler = getattr(handlers, "handle_" + action, None)
    if handler is None:
        raise ValueError(f"unknown action: {action}")
    return handler(job)
