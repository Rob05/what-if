export function closeRoomMenuIfOutside(menu, target) {
  if (menu && !menu.contains(target)) {
    menu.open = false
  }
}
