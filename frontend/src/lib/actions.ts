"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { login, signup } from "./api"

export async function loginAction(formData: FormData) {
  const email = formData.get("email") as string
  const password = formData.get("password") as string

  try {
    const data = await login(email, password)
    const cookieStore = await cookies()
    cookieStore.set("token", data.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24, // 24h
    })
  } catch {
    return { error: "Invalid email or password" }
  }

  redirect("/dashboard")
}

export async function signupAction(formData: FormData) {
  const name = formData.get("name") as string
  const email = formData.get("email") as string
  const password = formData.get("password") as string

  try {
    const data = await signup(name, email, password)
    const cookieStore = await cookies()
    cookieStore.set("token", data.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    })
  } catch {
    return { error: "Signup failed. Email may already be in use." }
  }

  redirect("/dashboard")
}

export async function logoutAction() {
  const cookieStore = await cookies()
  cookieStore.delete("token")
  redirect("/login")
}
