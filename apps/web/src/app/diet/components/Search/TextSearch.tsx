'use client'
import { useState } from 'react'
import { FoodItem } from '../../types/FoodItem'
import { searchFoods } from '../../lib/nutritionApi'

type TextSearchProps = {
  onResult: (results: FoodItem[]) => void
}

export default function TextSearch({ onResult }: TextSearchProps) {
  const [searchText, setSearchText] = useState<string>('')

  const handleSearch = async () => {
    if (!searchText.trim()) {
      alert('Please enter a search term')
      return
    }

    try {
      onResult(await searchFoods({ query: searchText.trim() }))
    } catch (error) {
      console.error('Text search error:', error)
      alert("Food search isn't working right now. You can still add the meal by hand.")
    }
  }

  return (
    <div className="flex gap-2 my-4">
      <input
        type="text"
        placeholder="Search for food (e.g., Apple, Banana)"
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        className="border p-2 rounded flex-grow"
      />
      <button
        onClick={handleSearch}
        className="bg-primary text-primary-foreground px-4 py-2 rounded"
      >
        Search
      </button>
    </div>
  )
}
