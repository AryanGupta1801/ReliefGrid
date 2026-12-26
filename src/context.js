import { createContext } from 'react'
export const Desk = createContext(null)
export const ID = (arr, id) => arr.find((i) => i.id === id)
