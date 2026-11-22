export const RATING_WORDS={
    1: 'Awful',
    2: 'Bad',
    3: 'Poor',
    4: 'Weak',
    5: 'Okay',
    6: 'Decent',
    7: 'Good',
    8: 'Great',
    9: 'Excellent',
    10: 'Masterpiece',
};

export const REVIEW_MAX_LENGTH=5000;

export function formatAverage(value) {
    return typeof value ==='number' ? value.toFixed(1) : '';
}

export function formatCount(count){
    if(count<1000) {
        return String(count);
    }
    const thousands=Math.round(count/100)/10;
    return `${String(thousands).replace(/\.0$/, '')}k`;
}

export function ratingsLabel(count){
    return `${formatCount(count)} ${count ===1 ? 'rating' : 'ratings'}`;
}