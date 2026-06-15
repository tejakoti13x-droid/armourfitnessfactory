const wheelCanvas = document.getElementById('spinWheelCanvas');
const ctx = wheelCanvas.getContext('2d');
const spinButton = document.getElementById('spinButton');
const resultModal = document.getElementById('resultModal');
const closeModal = document.getElementById('closeModal');
const claimButton = document.getElementById('claimButton');
const whatsappButton = document.getElementById('whatsappButton');
const prizeNameEl = document.getElementById('prizeName');
const prizeCodeEl = document.getElementById('prizeCode');
const expiryDateEl = document.getElementById('expiryDate');
const confettiRoot = document.getElementById('confettiRoot');

const wheelConfig = {
    sectors: [
        { label: '60% OFF', color: '#FF5A1F' },
        { label: 'FREE 1 MONTH', color: '#FFB800' },
        { label: '3+3 MONTHS', color: '#FB923C' },
        { label: 'YEARLY @ ₹7,499', color: '#F97316' },
        { label: 'YEARLY + 6M PT', color: '#FB8500' },
        { label: 'FREE YEARLY', color: '#F59E0B' }
    ],
    probabilities: [0.55, 0.225, 0.15, 0.07, 0.005, 0],
    whatsapp: '919347009385',
    accessKey: 'armourSpinAccess',
    completedKey: 'armourSpinCompleted'
};
const leadCaptureUrl = 'https://script.google.com/macros/s/AKfycbzmWQIeWbU6UEDh5uajOCzMBIwn185wZ2GHeuZ1VIVwxDGBbpP1qyEvqs6tz0M9lOxq/exec';

function createHiddenGoogleForm() {
    let iframe = document.querySelector('iframe[name="gsHiddenFrame"]');
    if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.name = 'gsHiddenFrame';
        iframe.style.display = 'none';
        document.body.appendChild(iframe);
    }
    return iframe;
}

function sendToGoogleScript(payload) {
    if (!leadCaptureUrl || leadCaptureUrl.includes('YOUR_SCRIPT_ID')) return;
    localStorage.setItem('armourLastWinPayload', JSON.stringify(payload));
    localStorage.setItem('armourLastWinStatus', 'submitted');
    createHiddenGoogleForm();
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = leadCaptureUrl;
    form.target = 'gsHiddenFrame';
    Object.entries(payload).forEach(([key, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = value;
        form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
    setTimeout(() => form.remove(), 1000);
}

let currentRotation = 0;
let isSpinning = false;
let hasSpun = false;
let currentReward = '';
let currentCode = '';
let currentSpinId = '';
let wheelRadius = 0;
let winRecordSent = false;

function generateSpinId() {
    return `spin-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
}

function setCanvasSize() {
    const maxSize = Math.min(window.innerWidth * 0.82, 450);
    const size = Math.max(280, maxSize);
    wheelCanvas.width = size * devicePixelRatio;
    wheelCanvas.height = size * devicePixelRatio;
    wheelCanvas.style.width = `${size}px`;
    wheelCanvas.style.height = `${size}px`;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    wheelRadius = size / 2 - 18;
}

function drawWheel() {
    const center = wheelCanvas.width / 2 / devicePixelRatio;
    const radius = wheelRadius;
    const slice = (Math.PI * 2) / wheelConfig.sectors.length;
    ctx.clearRect(0, 0, wheelCanvas.width, wheelCanvas.height);

    wheelConfig.sectors.forEach((sector, index) => {
        const start = index * slice;
        ctx.beginPath();
        ctx.moveTo(center, center);
        ctx.arc(center, center, radius, start, start + slice);
        ctx.closePath();
        ctx.fillStyle = sector.color;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.save();
        ctx.translate(center, center);
        ctx.rotate(start + slice / 2);
        ctx.fillStyle = '#111827';
        ctx.font = '600 13px Inter';
        ctx.textAlign = 'right';
        const words = sector.label.split(' ');
        let offset = -13;
        words.forEach(word => {
            ctx.fillText(word, radius - 22, offset);
            offset += 16;
        });
        ctx.restore();
    });

    ctx.save();
    ctx.translate(center, center);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 12, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,90,31,0.24)';
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.restore();
}

function selectSector() {
    const r = Math.random();
    let cumulative = 0;
    for (let i = 0; i < wheelConfig.probabilities.length; i += 1) {
        cumulative += wheelConfig.probabilities[i];
        if (r <= cumulative) return i;
    }
    return wheelConfig.probabilities.length - 1;
}

function generateRewardCode(value) {
    const label = value.toString().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6).padEnd(6, 'X');
    return `ARMOUR-${label}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function getExpiryDate() {
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + 7);
    return expiry.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
}

function buildWhatsAppMessage() {
    const expiry = getExpiryDate();
    return [
        '🎉 Congratulations!',
        '',
        `🏆 You Won: ${currentReward}`,
        '',
        `Redeemable code: ${currentCode}`,
        '',
        'You’re one step closer to your fitness transformation at Armour Fitness Factory.',
        '',
        `⏰ Claim Before: ${expiry}`,
        '',
        'Your prize has been reserved and is waiting for you.',
        '',
        '📍 Visit Armour Fitness Factory to redeem your reward.',
        '',
        '📞 9347009385 | 7396227023',
        '',
        '⚠️ Terms & Conditions Apply.',
        '',
        '🔥 Claim your prize before it expires!'
    ].join('\n');
}

function openWhatsApp() {
    const message = buildWhatsAppMessage();
    const url = `https://wa.me/${wheelConfig.whatsapp}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
}

async function fetchUserWins(mobile) {
    if (!mobile) return [];
    const normalizedMobile = String(mobile).replace(/\D/g, '');
    if (normalizedMobile.length !== 10) return [];

    try {
        const url = leadCaptureUrl + '?action=get&mobile=' + encodeURIComponent(normalizedMobile);
        const response = await fetch(url);
        if (!response.ok) return [];
        const data = await response.json();
        return data.records || data || [];
    } catch {
        return [];
    }
}

function recordWinToSheet() {
    if (winRecordSent) return;
    const leadRaw = localStorage.getItem('armourSpinLead');
    if (!leadRaw) return;
    const lead = JSON.parse(leadRaw);
    const payload = {
        type: 'win',
        recordType: 'win',
        fullName: lead.fullName || '',
        mobile: String(lead.mobile || '').replace(/\D/g, ''),
        age: lead.age || '',
        gender: lead.gender || '',
        fitnessGoal: lead.fitnessGoal || '',
        currentWeight: lead.currentWeight || '',
        targetWeight: lead.targetWeight || '',
        experience: lead.experience || '',
        startDate: lead.startDate || '',
        contactMethod: lead.contactMethod || '',
        wonOffer: currentReward || '',
        rewardCode: currentCode || '',
        spinId: currentSpinId || '',
        timestamp: new Date().toISOString()
    };

    winRecordSent = true;
    localStorage.setItem('armourWinRecorded', 'true');
    localStorage.setItem('armourLastWinPayload', JSON.stringify(payload));
    sendToGoogleScript(payload);
}

function isAccessAllowed() {
    try {
        const raw = localStorage.getItem(wheelConfig.accessKey);
        if (!raw) return false;
        const data = JSON.parse(raw);
        return data.allowed && data.expires > Date.now();
    } catch {
        return false;
    }
}

function hasSpinCompleted() {
    return localStorage.getItem(wheelConfig.completedKey) === 'true';
}

function markSpinCompleted() {
    localStorage.setItem(wheelConfig.completedKey, 'true');
}

function showResult(reward) {
    currentReward = reward;
    currentCode = generateRewardCode(reward);
    currentSpinId = generateSpinId();
    prizeNameEl.textContent = reward;
    prizeCodeEl.textContent = currentCode;
    expiryDateEl.textContent = getExpiryDate();
    resultModal.classList.add('visible');
    confettiBurst();
    localStorage.setItem('armourWinData', JSON.stringify({ wonOffer: currentReward, rewardCode: currentCode, spinId: currentSpinId, timestamp: new Date().toISOString() }));
    recordWinToSheet();
}

function hideResult() {
    resultModal.classList.remove('visible');
}

function createConfettiPiece() {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.top = '-24px';
    piece.style.background = ['#FF5A1F', '#FFB800', '#F97316', '#F59E0B'][Math.floor(Math.random() * 4)];
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    confettiRoot.appendChild(piece);
    setTimeout(() => piece.remove(), 2200);
}

function confettiBurst() {
    for (let i = 0; i < 18; i += 1) {
        setTimeout(createConfettiPiece, i * 50);
    }
}

function spinWheel() {
    if (isSpinning || hasSpun) return;
    if (!isAccessAllowed()) {
        window.location.href = 'index.html';
        return;
    }
    isSpinning = true;
    spinButton.disabled = true;
    spinButton.textContent = 'SPINNING...';

    const targetIndex = selectSector();
    const slice = (Math.PI * 2) / wheelConfig.sectors.length;
    const randomOffset = Math.random() * slice * 0.6 - slice * 0.3;
    const targetAngle = (Math.PI * 2 * 7) + ((wheelConfig.sectors.length - targetIndex - 0.5) * slice) + randomOffset;
    const startRotation = currentRotation;
    const duration = 4200;
    const startTime = performance.now();

    function animate(time) {
        const elapsed = time - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3.1);
        currentRotation = startRotation + (targetAngle - startRotation) * eased;
        wheelCanvas.style.transform = `rotate(${currentRotation}rad)`;

        if (progress < 1) {
            requestAnimationFrame(animate);
        } else {
            hasSpun = true;
            markSpinCompleted();
            isSpinning = false;
            spinButton.textContent = 'SPIN COMPLETED';
            const reward = wheelConfig.sectors[targetIndex].label;
            showResult(reward);
        }
    }

    requestAnimationFrame(animate);
}

function init() {
    if (!isAccessAllowed()) {
        window.location.href = 'index.html';
        return;
    }
    setCanvasSize();
    drawWheel();
    window.addEventListener('resize', () => {
        setCanvasSize();
        drawWheel();
    });
    if (hasSpinCompleted()) {
        hasSpun = true;
        spinButton.disabled = true;
        spinButton.textContent = 'SPIN COMPLETED';
    }
    spinButton.addEventListener('click', spinWheel);
    closeModal.addEventListener('click', hideResult);
    claimButton.addEventListener('click', openWhatsApp);
    whatsappButton.addEventListener('click', openWhatsApp);
}

init();
