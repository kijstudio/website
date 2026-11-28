"use client"

import * as React from "react"
import { useState, useEffect } from "react"
import Link from "next/link"
import styles from "./slider.module.css"

// Interface for items that can be rendered in the slider
export interface SliderItem {
  title?: string
  image: string
  imageAlt?: string
  id: string | number
  link?: string // Optional link URL for item click navigation
  slug?: string // Optional slug for navigation to detail page
  fullImageUrl?: string // Optional full image URL for navigation to detail page
  description?: string // Optional description text to display in hover content
  [key: string]: any // Allow any additional props for custom rendering
}

interface SliderProps {
  // Replace React.ReactNode[] with SliderItem[]
  items: SliderItem[]
  // Add a render prop for custom hover content
  renderHoverContent?: (item: SliderItem) => React.ReactNode
  itemsPerPageDefault?: number
  breakpoints?: {
    mobile: number
    tablet: number
    desktop: number
  }
  mobileItems?: number
  tabletItems?: number
  transitionDuration?: number
  onItemClick?: (item: SliderItem) => void | boolean // Optional callback for custom click handling
  enableFullScreenView?: boolean // Flag to enable/disable fullscreen popup globally
  fullScreenPredicate?: (item: SliderItem) => boolean // Predicate function to enable fullscreen for specific items
  disableNavigation?: boolean // Flag to disable navigation
  loop?: boolean // Flag to enable/disable looping for mobile view
  autoplay?: boolean // Flag to enable/disable automatic slide changes
  autoplayInterval?: number // Time in ms between automatic slide changes
}

const Slider: React.FC<SliderProps> = ({
  items,
  renderHoverContent,
  itemsPerPageDefault = 4,
  breakpoints = { mobile: 768, tablet: 992, desktop: 1200 },
  mobileItems = 1,
  tabletItems = 2,
  transitionDuration = 500,
  onItemClick,
  enableFullScreenView = true, // Default to enabled
  fullScreenPredicate,
  disableNavigation = false, // Default to enabled
  loop = false, // Default to disabled
  autoplay = false, // Default to disabled
  autoplayInterval = 5000, // Default to 5 seconds
}) => {
  // Slider state
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isAnimating, setIsAnimating] = useState(false)
  const [itemsPerPage, setItemsPerPage] = useState(itemsPerPageDefault)
  const maxIndex = Math.max(0, items.length - itemsPerPage)

  // Fullscreen popup state
  const [fullscreenImage, setFullscreenImage] = useState<SliderItem | null>(
    null,
  )

  // Fullscreen zoom: null = fitted view. When set, the image is shown
  // enlarged across the whole screen and the overlay becomes scrollable,
  // scrolled so the clicked point (fx/fy, 0..1 of the image) sits under the
  // cursor (clickX/clickY, viewport px).
  const [zoom, setZoom] = useState<{
    width: number
    height: number
    fx: number
    fy: number
    clickX: number
    clickY: number
  } | null>(null)
  const overlayRef = React.useRef<HTMLDivElement>(null)
  const fittedImgRef = React.useRef<HTMLImageElement>(null)
  const zoomedImgRef = React.useRef<HTMLImageElement>(null)
  // Mouse drag-to-pan while zoomed
  const panRef = React.useRef<{
    x: number
    y: number
    scrollLeft: number
    scrollTop: number
    moved: boolean
  } | null>(null)
  const [isPanning, setIsPanning] = useState(false)

  // After zooming in, scroll so the clicked point stays under the cursor
  React.useLayoutEffect(() => {
    const overlay = overlayRef.current
    const img = zoomedImgRef.current
    if (!zoom || !overlay || !img) return
    overlay.scrollTo(
      img.offsetLeft + zoom.fx * zoom.width - zoom.clickX,
      img.offsetTop + zoom.fy * zoom.height - zoom.clickY,
    )
  }, [zoom])

  // State to track if we're in mobile view
  const [isMobileView, setIsMobileView] = useState(false)

  // State to track if user is hovering over the slider
  const [isPaused, setIsPaused] = useState(false)

  // Reference to the slider container for touch events
  const sliderRef = React.useRef<HTMLDivElement>(null)

  // Track autoplay direction (1 = forward, -1 = backward)
  const [autoplayDirection, setAutoplayDirection] = useState(1)

  // Track touch/swipe state
  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [touchEnd, setTouchEnd] = useState<number | null>(null)
  const [isSwiping, setIsSwiping] = useState(false)

  // Minimum swipe distance (in px)
  const minSwipeDistance = 50

  // Update itemsPerPage on window resize
  useEffect(() => {
    // Calculate number of items per page based on screen size
    const getItemsPerPage = () => {
      if (typeof window !== "undefined") {
        // For mobile screens
        if (window.innerWidth <= breakpoints.mobile) return mobileItems
        // For tablet screens
        if (window.innerWidth <= breakpoints.tablet) return tabletItems
      }
      return itemsPerPageDefault // Default for desktop
    }

    const handleResize = () => {
      const newItemsPerPage = getItemsPerPage()

      // Check if itemsPerPage has changed
      if (newItemsPerPage !== itemsPerPage) {
        setItemsPerPage(newItemsPerPage)

        // Adjust currentIndex to maintain visibility of current items when possible
        const currentFirstVisible = currentIndex

        // Determine a new index that keeps the first visible item still visible if possible
        const maxNewIndex = items.length - newItemsPerPage
        let newIndex = Math.min(currentFirstVisible, maxNewIndex)

        // Ensure we don't go beyond bounds
        newIndex = Math.max(0, Math.min(newIndex, maxNewIndex))

        // Only update if the index needs to change
        if (newIndex !== currentIndex) {
          setCurrentIndex(newIndex)
        }
      }
    }

    if (typeof window !== "undefined") {
      setItemsPerPage(getItemsPerPage())
      window.addEventListener("resize", handleResize)
      return () => window.removeEventListener("resize", handleResize)
    }
  }, [
    currentIndex,
    itemsPerPage,
    items.length,
    breakpoints.mobile,
    breakpoints.tablet,
    mobileItems,
    tabletItems,
    itemsPerPageDefault,
  ])

  // Update mobile view state on window resize
  useEffect(() => {
    const checkMobileView = () => {
      if (typeof window !== "undefined") {
        setIsMobileView(window.innerWidth <= breakpoints.mobile)
      }
    }

    if (typeof window !== "undefined") {
      checkMobileView()
      window.addEventListener("resize", checkMobileView)
      return () => window.removeEventListener("resize", checkMobileView)
    }
  }, [breakpoints.mobile])

  // Calculate offset for slider position
  const calculateOffset = () => {
    // Since we're using percentage widths for items, we can use a simpler calculation
    const itemWidth = 100 / itemsPerPage
    return currentIndex * -itemWidth
  }

  const handlePrev = () => {
    if (isAnimating) return

    // Check if at the beginning and loop is enabled for mobile view
    if (currentIndex === 0 && loop && isMobileView) {
      setIsAnimating(true)

      // Loop to the end
      setCurrentIndex(maxIndex)

      // Then after animation is complete, allow next transition
      setTimeout(() => setIsAnimating(false), transitionDuration)
      return
    }

    // Regular behavior if not looping or not at the beginning
    if (currentIndex === 0) return
    setIsAnimating(true)

    // First move the state, which will update the visible elements
    setCurrentIndex(prev => Math.max(prev - 1, 0))

    // Then after animation is complete, allow next transition
    setTimeout(() => setIsAnimating(false), transitionDuration)
  }

  const handleNext = () => {
    if (isAnimating) return

    // Check if at the end and loop is enabled for mobile view
    if (currentIndex === maxIndex && loop && isMobileView) {
      setIsAnimating(true)

      // Loop to the beginning
      setCurrentIndex(0)

      // Then after animation is complete, allow next transition
      setTimeout(() => setIsAnimating(false), transitionDuration)
      return
    }

    // Regular behavior if not looping or not at the end
    if (currentIndex === maxIndex) return
    setIsAnimating(true)

    // First move the state, which will update the visible elements
    setCurrentIndex(prev => Math.min(prev + 1, maxIndex))

    // Then after animation is complete, allow next transition
    setTimeout(() => setIsAnimating(false), transitionDuration)
  }

  // Check if fullscreen should be enabled for this specific item
  const shouldOpenFullscreen = (item: SliderItem) =>
    fullScreenPredicate ? fullScreenPredicate(item) : enableFullScreenView

  // Items with a link render as a real <a href> (crawlable, supports
  // cmd/middle-click); navigation itself is handled by <Link>.
  const getItemHref = (item: SliderItem) =>
    item.link && !disableNavigation ? item.link : undefined

  // Handle item click - trigger fullscreen popup if enabled.
  // Returns true when the click was consumed (so a wrapping link must not navigate).
  const handleItemClick = (
    item: SliderItem,
    event: React.MouseEvent,
  ): boolean => {
    if (onItemClick) {
      // If onItemClick returns false explicitly, stop further processing
      const result = onItemClick(item)
      if (result === false) return true
    }

    if (shouldOpenFullscreen(item)) {
      setFullscreenImage(item)
      return true
    }

    return false
  }

  // Click on a linked tile: let <Link> navigate unless swiping or the
  // item opens in the fullscreen viewer instead.
  const handleLinkedItemClick = (
    item: SliderItem,
    event: React.MouseEvent<HTMLAnchorElement>,
  ) => {
    if (isSwiping || handleItemClick(item, event)) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  // Close fullscreen popup
  const closeFullscreen = () => {
    setFullscreenImage(null)
    setZoom(null)
  }

  // Handle keyboard events for accessibility
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (fullscreenImage) {
        if (e.key === "Escape") {
          closeFullscreen()
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [fullscreenImage])

  // Handle automatic slide changes when autoplay is enabled
  useEffect(() => {
    if (!autoplay || isPaused || isAnimating) return

    const interval = setInterval(() => {
      if (loop) {
        // With loop enabled, always move forward and loop around
        if (currentIndex === maxIndex) {
          setIsAnimating(true)
          setCurrentIndex(0)
          setTimeout(() => setIsAnimating(false), transitionDuration)
        } else {
          setIsAnimating(true)
          setCurrentIndex(prev => Math.min(prev + 1, maxIndex))
          setTimeout(() => setIsAnimating(false), transitionDuration)
        }
      } else {
        // Without loop, reverse direction at ends
        if (autoplayDirection === 1 && currentIndex === maxIndex) {
          // At the end, reverse direction to backward
          setAutoplayDirection(-1)
          setIsAnimating(true)
          setCurrentIndex(prev => Math.max(prev - 1, 0))
          setTimeout(() => setIsAnimating(false), transitionDuration)
        } else if (autoplayDirection === -1 && currentIndex === 0) {
          // At the beginning, reverse direction to forward
          setAutoplayDirection(1)
          setIsAnimating(true)
          setCurrentIndex(prev => Math.min(prev + 1, maxIndex))
          setTimeout(() => setIsAnimating(false), transitionDuration)
        } else {
          // Normal movement based on current direction
          setIsAnimating(true)
          if (autoplayDirection === 1) {
            setCurrentIndex(prev => Math.min(prev + 1, maxIndex))
          } else {
            setCurrentIndex(prev => Math.max(prev - 1, 0))
          }
          setTimeout(() => setIsAnimating(false), transitionDuration)
        }
      }
    }, autoplayInterval)

    return () => clearInterval(interval)
  }, [
    autoplay,
    isPaused,
    currentIndex,
    maxIndex,
    loop,
    autoplayInterval,
    isAnimating,
    transitionDuration,
    autoplayDirection,
  ])

  // Setup touch event handlers for mobile
  useEffect(() => {
    const sliderElement = sliderRef.current
    if (!sliderElement || !autoplay) return

    let touchTimeout: NodeJS.Timeout | null = null

    // Resume autoplay after a delay when user stops touching
    const handleAutoplayResume = () => {
      // Resume autoplay after 3 seconds of no interaction
      touchTimeout = setTimeout(() => {
        setIsPaused(false)
      }, 3000)
    }

    // Clean up event handlers
    return () => {
      if (touchTimeout) {
        clearTimeout(touchTimeout)
      }
    }
  }, [autoplay])

  // Handle swipe gestures
  const handleTouchStart = (e: React.TouchEvent) => {
    // Handle swipe detection
    setTouchStart(e.targetTouches[0].clientX)
    setTouchEnd(null)
    setIsSwiping(false)

    // Pause autoplay during interaction if enabled
    if (autoplay) {
      setIsPaused(true)
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX)
    setIsSwiping(true)
  }

  const handleTouchEnd = () => {
    // Handle swipe navigation
    if (touchStart && touchEnd) {
      const distance = touchStart - touchEnd
      const isLeftSwipe = distance > minSwipeDistance
      const isRightSwipe = distance < -minSwipeDistance

      if (isLeftSwipe && !isAnimating) {
        handleNext()
      } else if (isRightSwipe && !isAnimating) {
        handlePrev()
      }
    }

    // Reset swipe state
    setTimeout(() => {
      setIsSwiping(false)
    }, 300)

    // Reset touch coordinates
    setTouchStart(null)
    setTouchEnd(null)

    // Resume autoplay after a delay if enabled
    if (autoplay) {
      setTimeout(() => {
        setIsPaused(false)
      }, 3000)
    }
  }

  // Prevent click when swiping
  const handleItemClickWithSwipePrevention = (
    item: SliderItem,
    event: React.MouseEvent,
  ) => {
    if (isSwiping) {
      event.preventDefault()
      event.stopPropagation()
      return
    }

    handleItemClick(item, event)
  }

  // Default hover content if no custom renderer is provided
  const defaultHoverContent = (item: SliderItem) => {
    const shouldRender = item.title || item.description
    return (
      <div className={styles.hoverContent}>
        {shouldRender && (
          <div className={styles.hoverContentInner}>
            {item.title && item.title.trim() !== "" && (
              <h3 className={styles.imageTitle}>{item.title}</h3>
            )}
            {item.description && item.description.trim() !== "" && (
              <p className={styles.imageDetails}>{item.description}</p>
            )}
            {item.link && getItemHref(item) && (
              // The whole tile is already a link — keep this purely visual
              // (no nested interactive element inside the <a>).
              <div className={styles.linkIndicator}>View Details</div>
            )}
            {item.link && !getItemHref(item) && (
              <div
                className={styles.linkIndicator}
                onClick={e => {
                  e.stopPropagation() // Prevent event bubbling to parent
                  if (!isSwiping) {
                    handleItemClick(item, e)
                  }
                }}
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    handleItemClick(item, e as any)
                  }
                }}
                aria-label={`View details for ${item.title || "item"}`}
              >
                View Details
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  // Process items to add positioning and visibility logic
  const sliderItems = items.map((item, index) => {
    // Determine if this item should be visible in the current view
    const isVisible =
      index >= currentIndex && index < currentIndex + itemsPerPage

    // Dynamic class to handle first and last visible items
    const isFirstVisible = index === currentIndex
    const isLastVisible =
      index === currentIndex + itemsPerPage - 1 || index === items.length - 1

    // Build class names for the slider tile
    const tileClassNames = [styles.sliderTile]
    if (isFirstVisible) tileClassNames.push(styles.firstTile)
    if (isLastVisible) tileClassNames.push(styles.lastTile)

    // Calculate tile width based on items per page
    const tileWidth = 100 / itemsPerPage

    // Add clickable behavior if item has a link or fullscreen view is enabled
    const isClickable = !!item.link || !!onItemClick || enableFullScreenView

    // Custom class for mobile hover always-on effect
    const wrapperClassNames = [styles.itemWrapper]
    if (isClickable) wrapperClassNames.push(styles.clickable)

    // Apply visibility without animations for mobile view
    const mobileVisibilityStyle = isMobileView ? { opacity: 1 } : {}

    const itemHref = getItemHref(item)

    const tileContent = (
      <>
        <img
          src={item.image}
          alt={item.imageAlt || item.title || ""}
          style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover" }}
          loading="lazy"
        />
        {renderHoverContent
          ? renderHoverContent(item)
          : defaultHoverContent(item)}
      </>
    )

    return (
      <div
        key={item.id || index}
        className={tileClassNames.join(" ")}
        style={{
          width: `${tileWidth}%`,
          flex: `0 0 ${tileWidth}%`,
          opacity: isMobileView ? 1 : isVisible ? 1 : 0.3,
          transform: isVisible ? "scale(1)" : "scale(0.95)",
          cursor: isClickable ? "pointer" : "default",
          ...mobileVisibilityStyle,
        }}
      >
        {itemHref ? (
          <Link
            href={itemHref}
            className={`${wrapperClassNames.join(" ")} ${styles.itemLink}`}
            onClick={e => handleLinkedItemClick(item, e)}
          >
            {tileContent}
          </Link>
        ) : (
          <div
            className={wrapperClassNames.join(" ")}
            onClick={e =>
              isClickable && handleItemClickWithSwipePrevention(item, e)
            }
            onKeyDown={e => {
              if (isClickable && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault()
                handleItemClick(item, e as any)
              }
            }}
            role={isClickable ? "button" : undefined}
            tabIndex={isClickable ? 0 : undefined}
          >
            {tileContent}
          </div>
        )}
      </div>
    )
  })

  // Zoom level: big enough to fill the screen width and at least 2.5x the
  // fitted size, but never past the image's native resolution.
  const ZOOM_MIN = 2.5
  const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    e.stopPropagation()
    const img = fittedImgRef.current
    if (!img || !img.clientWidth || !img.naturalWidth) return
    const rect = img.getBoundingClientRect()
    const fitted = rect.width
    const native = img.naturalWidth / fitted
    const scale = Math.max(
      1,
      Math.min(native, Math.max(ZOOM_MIN, window.innerWidth / fitted)),
    )
    const width = Math.round(fitted * scale)
    setZoom({
      width,
      height: Math.round((width * img.naturalHeight) / img.naturalWidth),
      fx: (e.clientX - rect.left) / rect.width,
      fy: (e.clientY - rect.top) / rect.height,
      clickX: e.clientX,
      clickY: e.clientY,
    })
  }

  // A drag used for panning also fires a click — swallow it
  const consumePanClick = () => {
    const moved = panRef.current?.moved
    panRef.current = null
    return !!moved
  }

  const handleOverlayClick = () => {
    if (consumePanClick()) return
    closeFullscreen()
  }

  const handleZoomedImageClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (consumePanClick()) return
    setZoom(null)
  }

  const handlePanStart = (e: React.PointerEvent) => {
    // Touch/pen pan via native scrolling; only the mouse needs drag-to-pan
    if (!zoom || e.pointerType !== "mouse" || e.button !== 0) return
    const overlay = overlayRef.current!
    panRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: overlay.scrollLeft,
      scrollTop: overlay.scrollTop,
      moved: false,
    }
  }

  const handlePanMove = (e: React.PointerEvent) => {
    const pan = panRef.current
    if (!pan || !(e.buttons & 1)) return
    const dx = e.clientX - pan.x
    const dy = e.clientY - pan.y
    if (!pan.moved && Math.abs(dx) + Math.abs(dy) > 5) {
      pan.moved = true
      setIsPanning(true)
    }
    if (pan.moved) {
      overlayRef.current!.scrollTo(pan.scrollLeft - dx, pan.scrollTop - dy)
    }
  }

  const handlePanEnd = () => setIsPanning(false)

  return (
    <>
      <div
        ref={sliderRef}
        className={styles.sliderContainer}
        onMouseEnter={() => !isMobileView && setIsPaused(true)}
        onMouseLeave={() => !isMobileView && setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <button
          className={`${styles.sliderArrow} ${styles.left}`}
          onClick={handlePrev}
          disabled={
            (currentIndex === 0 && (!loop || !isMobileView)) || isAnimating
          }
          aria-label="Previous slide"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            fill="currentColor"
            viewBox="0 0 16 16"
          >
            <path
              fillRule="evenodd"
              d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0z"
            />
          </svg>
        </button>
        <div className={styles.sliderTrackContainer}>
          <div
            className={styles.sliderTrack}
            style={{
              transform: `translateX(${calculateOffset()}%)`,
              transition: `transform ${transitionDuration}ms cubic-bezier(0.25, 0.1, 0.25, 1.0)`,
              willChange: "transform",
            }}
          >
            {sliderItems}
          </div>
        </div>
        <button
          className={`${styles.sliderArrow} ${styles.right}`}
          onClick={handleNext}
          disabled={
            (currentIndex === maxIndex && (!loop || !isMobileView)) ||
            isAnimating
          }
          aria-label="Next slide"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            fill="currentColor"
            viewBox="0 0 16 16"
          >
            <path
              fillRule="evenodd"
              d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708z"
            />
          </svg>
        </button>
        {/* Mobile: show where you are in the gallery, so it's obvious there's more */}
        {isMobileView && maxIndex > 0 && (
          <div className={styles.slideCounter} aria-hidden="true">
            {currentIndex + 1} / {maxIndex + 1}
          </div>
        )}
      </div>

      {/* Fullscreen image popup */}
      {fullscreenImage && (
        <div
          ref={overlayRef}
          className={[
            styles.fullscreenOverlay,
            zoom ? styles.zoomed : "",
            isPanning ? styles.panning : "",
          ].join(" ")}
          onClick={handleOverlayClick}
          onPointerDown={handlePanStart}
          onPointerMove={handlePanMove}
          onPointerUp={handlePanEnd}
          onPointerCancel={handlePanEnd}
        >
          <button
            className={styles.closeButton}
            onClick={e => {
              e.stopPropagation()
              closeFullscreen()
            }}
            aria-label="Close fullscreen view"
            style={{
              position: "fixed",
              top: "20px",
              right: "20px",
              zIndex: 1001,
            }}
          >
            ×
          </button>
          {zoom ? (
            <div className={styles.zoomCanvas}>
              <img
                ref={zoomedImgRef}
                src={fullscreenImage.fullImageUrl || fullscreenImage.image}
                alt={fullscreenImage.imageAlt || fullscreenImage.title || ""}
                className={styles.zoomedImage}
                width={zoom.width}
                height={zoom.height}
                draggable={false}
                onClick={handleZoomedImageClick}
              />
            </div>
          ) : (
            <div
              className={styles.fullscreenContent}
              onClick={e => e.stopPropagation()}
            >
              <div className={styles.imageContainer}>
                <img
                  ref={fittedImgRef}
                  src={fullscreenImage.fullImageUrl || fullscreenImage.image}
                  alt={fullscreenImage.imageAlt || fullscreenImage.title || ""}
                  title={fullscreenImage.title || ""}
                  className={styles.fullscreenImage}
                  draggable={false}
                  onClick={handleImageClick}
                />
              </div>

              {fullscreenImage.title && (
                <div className={styles.fullscreenCaption}>
                  <h3>{fullscreenImage.title}</h3>
                  {fullscreenImage.description && (
                    <p>{fullscreenImage.description}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )
}

export default Slider
