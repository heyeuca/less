from .dispatch import dispatch
from .util import slug


def main(argv):
    action, name = argv
    return dispatch(action, slug(name))
