"use client"

import { useState, useEffect, useRef } from "react"
import { updateAdventure } from "@/lib/adventures"

type Props = {
  uid: string
  adventureId: string
  content: string
  onChange: (text: string) => void
}

export default function JournalTab({ uid, adventureId, content, onChange }: Props) {
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle")
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const unsavedRef = useRef<string | null>(null)

  const save = async () => {
    const text = unsavedRef.current
    if (text === null) return
    setStatus("saving")
    try {
      await updateAdventure(uid, adventureId, { storyContent: text })
      // Newer text may have been typed while this was saving.
      if (unsavedRef.current !== text) return
      unsavedRef.current = null
      setStatus("saved")
    } catch (err) {
      console.error("Failed to save journal:", err)
      setStatus("failed")
    }
  }

  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value)
    unsavedRef.current = e.target.value
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => void saveRef.current(), 500)
  }

  // Switching tabs unmounts this component, so flush whatever isn't saved yet.
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      void saveRef.current()
    }
  }, [])

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Journal</h3>
        <span role="status" className="text-xs text-gray-500">
          {status === "saving" && "Saving..."}
          {status === "saved" && "Saved"}
          {status === "failed" && (
            <button type="button" onClick={() => void save()} className="text-red-600 underline">
              Not saved. Try again
            </button>
          )}
        </span>
      </div>
      <textarea
        value={content}
        onChange={handleChange}
        placeholder="Write about your adventure..."
        className="w-full min-h-[300px] p-3 border rounded-lg text-sm resize-y focus:outline-none focus:ring-2 focus:ring-blue-300"
      />
    </div>
  )
}
