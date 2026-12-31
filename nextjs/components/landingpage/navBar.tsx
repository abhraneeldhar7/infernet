"use client"

import { useEffect, useState } from "react"

export default function PublicNavBar() {
    const [compactNavbar, setCompactNavbar] = useState(false)

    useEffect(() => {
        const versionPill = document.getElementById("version-pill")
        if (!versionPill) return

        const observer = new IntersectionObserver(
            ([entry]) => {
                setCompactNavbar(!entry.isIntersecting)
            },
            { threshold: 0, rootMargin: "0px" }
        )

        observer.observe(versionPill)
        return () => observer.disconnect()
    }, [])
    return (<></>)
}