'use client'
import useSWR from 'swr'
import { auth, db, doc, getDoc, updateDoc, getUserUID } from '../../../lib/firebase'
import Image from 'next/image'
import Link from 'next/link'
import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { onAuthStateChanged, User } from 'firebase/auth'

export const dynamic = 'force-dynamic' // ✅ Ensure dynamic rendering

const calculateAge = (birthDate: string) => {
  const birth = new Date(birthDate)
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const monthDiff = today.getMonth() - birth.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--
  }
  return age
}

export default function UserProfilePage() {
  const params = useParams()
  const username = Array.isArray(params!.username) ? params!.username[0] : params!.username
  const [currentUser, setCurrentUser] = useState<User | null>(null) // ✅ Track logged-in user
  const [userId, setUserId] = useState<string | null>(null) // ✅ Store fetched user ID
  const [updating, setUpdating] = useState(false)
  const [lookup, setLookup] = useState<'loading' | 'done' | 'failed'>('loading')

  // ✅ Monitor Authentication State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user)
    })
    return () => unsubscribe()
  }, [])

  // Fetch UID for the given username using shared helper
  useEffect(() => {
    const fetchUserId = async () => {
      if (!username) return
      try {
        setUserId(await getUserUID(username))
        setLookup('done')
      } catch (err) {
        console.error('Error looking up profile:', err)
        setLookup('failed')
      }
    }
    // Looking up a username needs a signed-in user, so wait for sign-in to settle.
    void auth.authStateReady().then(fetchUserId)
  }, [username])

  // ✅ Fetch User Profile by UID
  const fetchUserProfile = async () => {
    if (!userId) return null
    const userDoc = await getDoc(doc(db, `users/${userId}`))
    return userDoc.exists() ? userDoc.data() : null
  }

  const { data: userProfile, error, isLoading, mutate } = useSWR(userId ? `user/${userId}` : null, fetchUserProfile)

  const toggleVisibility = async (field: string) => {
    if (!userProfile || !userId) return
    setUpdating(true)
    try {
      const userRef = doc(db, `users/${userId}`)
      await updateDoc(userRef, {
        [field]: !userProfile[field]
      })
      mutate()
    } catch (err) {
      console.error('Error updating visibility:', err)
    }
    setUpdating(false)
  }

  if (lookup === 'failed' && !currentUser) return <div className="p-4">Sign in to view profiles.</div>
  if (error || lookup === 'failed') return <div className="p-4">Couldn&apos;t load this profile.</div>
  if (lookup === 'loading' || isLoading) return <div className="p-4">Loading profile...</div>
  if (!userProfile && currentUser?.uid === username)
    return (
      <div className="p-4">
        You haven&apos;t set up your profile yet.{' '}
        <Link href="/settings" className="text-blue-500 hover:underline">Set it up</Link>
      </div>
    )
  if (!userProfile) return <div className="p-4">Profile not found.</div>

  const name = userProfile.displayName || userProfile.username || 'Unnamed hiker'
  const isOwner = currentUser?.uid === userId // ✅ Only owner sees private info

  return (
    <div className="p-4">
      <h1>User Details</h1>
      <div className="flex items-center gap-4 mb-4">
        <Image
          src={userProfile.photoURL || "/logo-icon.svg"}
          alt="Profile"
          width={64}
          height={64}
          className="rounded-full"
          priority
        />
        <div>
          <h1 className="text-2xl font-bold">{name}</h1>
          {userProfile.username && <p className="text-gray-600">@{userProfile.username}</p>}
          {userProfile.shareEmail && <p className="text-sm text-gray-500">{userProfile.email}</p>}

          {/* ✅ Weight Visibility */}
          <p className="text-sm text-gray-500 flex items-center">
            Weight: {isOwner || userProfile.shareWeight ? (userProfile.weight ? `${userProfile.weight} kg` : 'Not set') : 'Hidden'}
            {isOwner && (
              <button
                className="ml-2 text-blue-500 text-sm"
                onClick={() => toggleVisibility('shareWeight')}
                disabled={updating}
              >
                {userProfile.shareWeight ? 'Hide' : 'Show'}
              </button>
            )}
          </p>

          {/* ✅ Sex Visibility */}
          <p className="text-sm text-gray-500 flex items-center">
            Sex: {isOwner || userProfile.shareSex ? (userProfile.sex ?? 'Not set') : 'Hidden'}
            {isOwner && (
              <button
                className="ml-2 text-blue-500 text-sm"
                onClick={() => toggleVisibility('shareSex')}
                disabled={updating}
              >
                {userProfile.shareSex ? 'Hide' : 'Show'}
              </button>
            )}
          </p>

          {/* ✅ Age Visibility */}
          <p className="text-sm text-gray-500 flex items-center">
            Age: {isOwner || userProfile.shareAge ? (userProfile.birthDate ? calculateAge(userProfile.birthDate) : 'Not set') : 'Hidden'}
            {isOwner && (
              <button
                className="ml-2 text-blue-500 text-sm"
                onClick={() => toggleVisibility('shareAge')}
                disabled={updating}
              >
                {userProfile.shareAge ? 'Hide' : 'Show'}
              </button>
            )}
          </p>
        </div>
      </div>

      <h2 className="text-xl font-semibold mb-4">Activities by {name}</h2>
      <p className="text-gray-500">Activity feed coming soon.</p>
    </div>
  )
}
