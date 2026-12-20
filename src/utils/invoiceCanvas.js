import { DEFAULT_LOGO, SHOP_INFO } from '../data/defaultData'
import { formatDisplayDateTime, formatMoney, getLocalDateParts } from './storage'

function loadImageSafe(src) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => {
      if (src !== DEFAULT_LOGO) {
        const fallback = new Image()
        fallback.onload = () => resolve(fallback)
        fallback.onerror = () => resolve(null)
        fallback.src = DEFAULT_LOGO
      } else {
        resolve(null)
      }
    }
    img.src = src || DEFAULT_LOGO
  })
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']
  const lines = []
  let currentLine = words[0]
  for (let i = 1; i < words.length; i += 1) {
    const testLine = `${currentLine} ${words[i]}`
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine
    } else {
      lines.push(currentLine)
      currentLine = words[i]
    }
  }
  lines.push(currentLine)
  return lines
}

export async function generateInvoiceImage(bill, logoSrc = DEFAULT_LOGO) {
  const width = 1080
  const paddingX = 56
  const contentWidth = width - paddingX * 2
  const items = Array.isArray(bill?.items) ? bill.items : []

  // Measure item rows first for exact dynamic canvas height
  const measureCanvas = document.createElement('canvas')
  const measureCtx = measureCanvas.getContext('2d')
  measureCtx.font = '600 22px Inter, system-ui, -apple-system, sans-serif'

  const rowLayouts = items.map((item) => {
    const nameLines = wrapText(measureCtx, item.name || 'Item', 410)
    const hasSku = Boolean(item.sku && String(item.sku).trim())
    const rowHeight = hasSku
      ? Math.max(76, nameLines.length * 28 + 38)
      : Math.max(66, nameLines.length * 28 + 26)
    return { item, nameLines, hasSku, rowHeight }
  })

  const tableRowsHeight = rowLayouts.reduce((sum, r) => sum + r.rowHeight, 0)
  const headerSectionHeight = 310
  const badgeRowHeight = 84
  const infoBoxesHeight = 176
  const tableHeaderHeight = 56
  const totalsSectionHeight = 225
  const footerHeight = 135

  const totalHeight =
    headerSectionHeight +
    badgeRowHeight +
    infoBoxesHeight +
    tableHeaderHeight +
    Math.max(tableRowsHeight, 76) +
    totalsSectionHeight +
    footerHeight

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = totalHeight
  const ctx = canvas.getContext('2d')

  // Base white background
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, totalHeight)

  // Subtle top navy accent bar
  const topGrad = ctx.createLinearGradient(0, 0, width, 0)
  topGrad.addColorStop(0, '#14213d')
  topGrad.addColorStop(1, '#0b3d91')
  ctx.fillStyle = topGrad
  ctx.fillRect(0, 0, width, 14)

  // Circular Shop Logo at top center
  const logoImg = await loadImageSafe(logoSrc)
  const logoRadius = 56
  const logoCenterX = width / 2
  const logoCenterY = 92

  ctx.save()
  ctx.beginPath()
  ctx.arc(logoCenterX, logoCenterY, logoRadius + 4, 0, Math.PI * 2)
  ctx.fillStyle = '#eef2f9'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#cbd5e1'
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(logoCenterX, logoCenterY, logoRadius, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()

  if (logoImg) {
    // Cover-fit image inside circle
    const scale = Math.max(
      (logoRadius * 2) / (logoImg.width || 240),
      (logoRadius * 2) / (logoImg.height || 240)
    )
    const drawW = (logoImg.width || 240) * scale
    const drawH = (logoImg.height || 240) * scale
    ctx.drawImage(
      logoImg,
      logoCenterX - drawW / 2,
      logoCenterY - drawH / 2,
      drawW,
      drawH
    )
  } else {
    ctx.fillStyle = '#14213d'
    ctx.fillRect(
      logoCenterX - logoRadius,
      logoCenterY - logoRadius,
      logoRadius * 2,
      logoRadius * 2
    )
    ctx.fillStyle = '#ffffff'
    ctx.font = '800 32px Inter, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('KM', logoCenterX, logoCenterY)
  }
  ctx.restore()

  // Shop Name, Address, Mobile, Email
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = '#14213d'
  ctx.font = '800 38px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(SHOP_INFO.name, width / 2, 198)

  ctx.fillStyle = '#475569'
  ctx.font = '600 19px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(SHOP_INFO.address, width / 2, 232)

  ctx.fillStyle = '#64748b'
  ctx.font = '500 18px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(`Mobile: ${SHOP_INFO.mobile}   •   Email: ${SHOP_INFO.email}`, width / 2, 264)

  // Header divider line
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(paddingX, 294)
  ctx.lineTo(width - paddingX, 294)
  ctx.stroke()

  // Pill badge on left & Invoice number + Date on right
  const badgeY = 320
  drawRoundedRect(ctx, paddingX, badgeY, 316, 46, 23)
  ctx.fillStyle = '#eff5ff'
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#bfdbfe'
  ctx.stroke()

  ctx.fillStyle = '#0b3d91'
  ctx.textAlign = 'center'
  ctx.font = '800 17px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText('TAX INVOICE / RETAIL BILL', paddingX + 158, badgeY + 29)

  ctx.textAlign = 'right'
  ctx.fillStyle = '#14213d'
  ctx.font = '800 24px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(`# ${bill.invoiceNo}`, width - paddingX, badgeY + 24)

  ctx.fillStyle = '#64748b'
  ctx.font = '500 17px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(formatDisplayDateTime(bill.createdAt), width - paddingX, badgeY + 50)

  // Two-column rounded info boxes
  const boxY = 398
  const boxGap = 24
  const boxWidth = (contentWidth - boxGap) / 2
  const boxHeight = 148

  // Left Box: BILLED TO (CUSTOMER)
  drawRoundedRect(ctx, paddingX, boxY, boxWidth, boxHeight, 14)
  ctx.fillStyle = '#f8fafc'
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#e2e8f0'
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#64748b'
  ctx.font = '700 14px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText('BILLED TO (CUSTOMER)', paddingX + 24, boxY + 34)

  ctx.fillStyle = '#0f172a'
  ctx.font = '700 23px Inter, system-ui, -apple-system, sans-serif'
  const custName = bill.customerName?.trim() || 'Walk-in Customer'
  ctx.fillText(custName.slice(0, 30), paddingX + 24, boxY + 72)

  ctx.fillStyle = '#475569'
  ctx.font = '500 18px Inter, system-ui, -apple-system, sans-serif'
  const custPhone = bill.customerPhone?.trim()
    ? `Phone: ${bill.customerPhone.trim()}`
    : 'Phone: Not Provided'
  ctx.fillText(custPhone, paddingX + 24, boxY + 106)

  // Right Box: PAYMENT & PROCESSING
  const rightBoxX = paddingX + boxWidth + boxGap
  drawRoundedRect(ctx, rightBoxX, boxY, boxWidth, boxHeight, 14)
  ctx.fillStyle = '#f8fafc'
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#e2e8f0'
  ctx.stroke()

  ctx.fillStyle = '#64748b'
  ctx.font = '700 14px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText('PAYMENT & PROCESSING', rightBoxX + 24, boxY + 34)

  // Mode badge
  const modeLabel = `MODE: ${String(bill.paymentMode || 'Cash').toUpperCase()}`
  ctx.font = '700 15px Inter, system-ui, -apple-system, sans-serif'
  const modeWidth = ctx.measureText(modeLabel).width + 26
  drawRoundedRect(ctx, rightBoxX + 24, boxY + 50, modeWidth, 32, 8)
  ctx.fillStyle = '#dbeafe'
  ctx.fill()
  ctx.fillStyle = '#0b3d91'
  ctx.fillText(modeLabel, rightBoxX + 37, boxY + 71)

  // Billed By
  ctx.fillStyle = '#334155'
  ctx.font = '600 17px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(
    `Billed By: ${bill.billedBy?.trim() || 'sanu'}`,
    rightBoxX + 24 + modeWidth + 16,
    boxY + 71
  )

  // Payment Status with green checkmark when Cleared / Settled
  const isSettled = bill.paymentStatus === 'Cleared / Settled'
  const statusY = boxY + 114
  if (isSettled) {
    ctx.beginPath()
    ctx.arc(rightBoxX + 34, statusY - 6, 10, 0, Math.PI * 2)
    ctx.fillStyle = '#16a34a'
    ctx.fill()

    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(rightBoxX + 29, statusY - 6)
    ctx.lineTo(rightBoxX + 33, statusY - 2)
    ctx.lineTo(rightBoxX + 40, statusY - 10)
    ctx.stroke()

    ctx.fillStyle = '#15803d'
  } else {
    ctx.beginPath()
    ctx.arc(rightBoxX + 34, statusY - 6, 10, 0, Math.PI * 2)
    ctx.fillStyle = '#d97706'
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.font = '800 13px Inter, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('!', rightBoxX + 34, statusY - 1)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#b45309'
  }

  ctx.font = '700 18px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(`Status: ${bill.paymentStatus || 'Cleared / Settled'}`, rightBoxX + 52, statusY)

  // Itemized Table Header
  const tableY = boxY + boxHeight + 28
  drawRoundedRect(ctx, paddingX, tableY, contentWidth, tableHeaderHeight, 10)
  ctx.fillStyle = '#14213d'
  ctx.fill()

  const colIndexX = paddingX + 28
  const colDescX = paddingX + 76
  const colQtyX = paddingX + 585
  const colUnitX = paddingX + 775
  const colTotalX = width - paddingX - 24

  ctx.fillStyle = '#ffffff'
  ctx.font = '700 15px Inter, system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('#', colIndexX, tableY + 34)
  ctx.textAlign = 'left'
  ctx.fillText('ITEM DESCRIPTION & SKU', colDescX, tableY + 34)
  ctx.textAlign = 'center'
  ctx.fillText('QTY', colQtyX, tableY + 34)
  ctx.textAlign = 'right'
  ctx.fillText('UNIT PRICE', colUnitX, tableY + 34)
  ctx.fillText('LINE TOTAL', colTotalX, tableY + 34)

  // Table Rows
  let currentY = tableY + tableHeaderHeight
  rowLayouts.forEach((layout, idx) => {
    const { item, nameLines, hasSku, rowHeight } = layout
    ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc'
    ctx.fillRect(paddingX, currentY, contentWidth, rowHeight)

    // Bottom row hairline
    ctx.strokeStyle = '#e2e8f0'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(paddingX, currentY + rowHeight)
    ctx.lineTo(width - paddingX, currentY + rowHeight)
    ctx.stroke()

    const textBaseY = hasSku ? currentY + 32 : currentY + 39

    ctx.fillStyle = '#64748b'
    ctx.font = '600 19px Inter, system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(String(idx + 1), colIndexX, textBaseY)

    ctx.textAlign = 'left'
    ctx.fillStyle = '#0f172a'
    ctx.font = '600 21px Inter, system-ui, -apple-system, sans-serif'
    nameLines.forEach((line, lineIdx) => {
      ctx.fillText(line, colDescX, textBaseY + lineIdx * 26)
    })

    if (hasSku) {
      const skuY = textBaseY + nameLines.length * 26 - 2
      ctx.fillStyle = '#64748b'
      ctx.font = '500 15px Inter, system-ui, -apple-system, sans-serif'
      ctx.fillText(`SKU: ${String(item.sku).trim()}`, colDescX, skuY)
    }

    ctx.textAlign = 'center'
    ctx.fillStyle = '#0f172a'
    ctx.font = '700 20px Inter, system-ui, -apple-system, sans-serif'
    ctx.fillText(String(item.qty), colQtyX, textBaseY)

    ctx.textAlign = 'right'
    ctx.fillStyle = '#334155'
    ctx.font = '500 20px Inter, system-ui, -apple-system, sans-serif'
    ctx.fillText(formatMoney(item.price), colUnitX, textBaseY)

    ctx.fillStyle = '#0f172a'
    ctx.font = '700 21px Inter, system-ui, -apple-system, sans-serif'
    ctx.fillText(formatMoney(item.price * item.qty), colTotalX, textBaseY)

    currentY += rowHeight
  })

  // Right-aligned Totals Box
  const totalsTopY = currentY + 28
  const totalsBoxW = 410
  const totalsBoxX = width - paddingX - totalsBoxW

  ctx.textAlign = 'left'
  ctx.fillStyle = '#475569'
  ctx.font = '600 20px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText('Subtotal', totalsBoxX + 12, totalsTopY + 24)

  ctx.textAlign = 'right'
  ctx.fillStyle = '#0f172a'
  ctx.font = '700 21px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(formatMoney(bill.subtotal), width - paddingX - 12, totalsTopY + 24)

  // Discount line (red with minus sign)
  const discountVal = Math.max(0, Number(bill.discountAmount) || 0)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#dc2626'
  ctx.font = '600 20px Inter, system-ui, -apple-system, sans-serif'
  const discountLabel =
    bill.discountType === 'percent' && Number(bill.discountValue) > 0
      ? `Discount (${Number(bill.discountValue)}%)`
      : 'Discount'
  ctx.fillText(discountLabel, totalsBoxX + 12, totalsTopY + 62)

  ctx.textAlign = 'right'
  ctx.font = '700 21px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(`- ${formatMoney(discountVal)}`, width - paddingX - 12, totalsTopY + 62)

  // Highlighted Grand Total Pill
  const grandY = totalsTopY + 84
  drawRoundedRect(ctx, totalsBoxX, grandY, totalsBoxW, 74, 14)
  ctx.fillStyle = '#14213d'
  ctx.fill()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#cbd5e1'
  ctx.font = '700 18px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText('GRAND TOTAL', totalsBoxX + 22, grandY + 44)

  ctx.textAlign = 'right'
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 32px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(formatMoney(bill.grandTotal), width - paddingX - 22, grandY + 48)

  // Footer
  const footerStartY = totalHeight - 108
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(paddingX, footerStartY)
  ctx.lineTo(width - paddingX, footerStartY)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#14213d'
  ctx.font = '700 21px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText('Thank you for your patronage! Visit us again.', width / 2, footerStartY + 42)

  ctx.fillStyle = '#64748b'
  ctx.font = '500 16px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(
    'This is an authentic, computer-generated invoice produced by K.M MOBILE TECH.',
    width / 2,
    footerStartY + 74
  )

  const dataUrl = canvas.toDataURL('image/png')
  const blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))

  return { dataUrl, blob }
}

export async function copyInvoiceImageToClipboard(blob) {
  if (
    !blob ||
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof window.ClipboardItem === 'undefined'
  ) {
    return { copied: false, reason: 'Clipboard image copy is not supported in this browser.' }
  }

  try {
    await navigator.clipboard.write([
      new window.ClipboardItem({
        'image/png': blob,
      }),
    ])
    return { copied: true }
  } catch (err) {
    return {
      copied: false,
      reason: err?.message || 'Clipboard permission was denied.',
    }
  }
}

export function downloadInvoicePng(dataUrl, invoiceNo) {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = `${invoiceNo || 'KM-INVOICE'}.png`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

export function formatWhatsAppMessage(bill) {
  const customerName = bill.customerName?.trim() || 'Walk-in Customer'
  const { displayDate } = getLocalDateParts(bill.createdAt)
  const grandTotal = Number(bill.grandTotal) || 0
  const isSettled = bill.paymentStatus === 'Cleared / Settled'
  const paidAmount = isSettled ? grandTotal : 0
  const balanceDue = Math.max(0, grandTotal - paidAmount)

  const E_SPARK = String.fromCodePoint(0x2728)
  const E_DOC = String.fromCodePoint(0x1F4C4)
  const E_CAL = String.fromCodePoint(0x1F4C5)
  const E_CARD = String.fromCodePoint(0x1F4B3)
  const E_MONEY = String.fromCodePoint(0x1F4B0)
  const E_PIN = String.fromCodePoint(0x1F4CC)
  const E_LOC = String.fromCodePoint(0x1F4CD)
  const E_PHONE = String.fromCodePoint(0x1F4DE)
  const E_RUPEE = String.fromCodePoint(0x20B9)

  return `Greetings from K.M MOBILE TECH! ${E_SPARK}
Dear ${customerName},

We are pleased to have you as our valuable customer. Here are the details of your latest purchase:

${E_DOC} Invoice No: #${bill.invoiceNo}
${E_CAL} Date: ${displayDate}
${E_CARD} Invoice Amount: ${E_RUPEE}${grandTotal.toFixed(2)}
${E_MONEY} Paid Amount: ${E_RUPEE}${paidAmount.toFixed(2)}
${E_PIN} Balance Due: ${E_RUPEE}${balanceDue.toFixed(2)}

Thank you for choosing K.M MOBILE TECH! We look forward to serving you again.

Warm Regards,
K.M MOBILE TECH
${E_LOC} CITY TOWER, NEMMARA, PALAKKAD
${E_PHONE} 9037437175`
}

export function buildWhatsAppUrl(phone, message) {
  const digits = String(phone || '').replace(/\D/g, '')
  let formattedPhone = ''
  if (digits.length === 10) {
    formattedPhone = `91${digits}`
  } else if (digits.length === 11 && digits.startsWith('0')) {
    formattedPhone = `91${digits.slice(1)}`
  } else if (digits.length >= 11) {
    formattedPhone = digits
  }

  const encodedText = encodeURIComponent(message)
  return formattedPhone
    ? `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodedText}`
    : `https://api.whatsapp.com/send?text=${encodedText}`
}
