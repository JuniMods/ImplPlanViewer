/** Loads an address from the server, also if it is the current one. */
export const loadPage = (target?: string): void => {
  const { pathname, search } = window.location

  // Assigning the current address with a hash would only scroll.
  if (!target || target.replace(/#.*$/u, '') === `${pathname}${search}`) {
    window.location.reload()
  } else {
    window.location.assign(target)
  }
}
