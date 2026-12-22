
export const OUTCOMES = [ "0", "1", "2", "3", "4", "5", "6", "wide", "noBall", "bye", "legBye", "wicket", "runOut" ];


export const BALL_COUNTS = {

    powerplay: {
        top: [7191, 4913, 790, 75, 3045, 2, 863, 601, 75, 36, 285, 705, 25],
        middle: [988, 505, 84, 11, 285, 1, 74, 55, 8, 3, 20, 69, 3],
        tail: [356, 260, 35, 0, 44, 0, 30, 25, 3, 3, 11, 46, 4],
    },
    middle: {
        top: [3159, 6665, 1016, 25, 1381, 2, 832, 422, 50, 25, 140, 634, 20],
        middle: [4339, 6709, 869, 25, 1302, 0, 850, 483, 46, 21, 187, 645, 29],
        tail: [356, 260, 35, 0, 44, 0, 30, 25, 3, 3, 11, 46, 4],
    },
    death: {
        top: [357, 857, 188, 6, 328, 0, 223, 124, 24, 5, 22, 160, 8],
        middle: [1823, 3437, 770, 17, 1110, 0, 963, 586, 72, 36, 152, 647, 64],
        tail: [966, 1185, 239, 7, 314, 0, 213, 202, 20, 31, 61, 291, 53],
    },

}

export const FREE_HIT_COUNTS = [59, 87, 22, 0, 67, 0, 51, 20, 8, 3, 8, 0, 1];

export const WIDE_EXTRA_RUNS = [[0, 2335], [1, 88], [2, 6], [3, 1], [4, 88]];
export const NO_BALL_BAT_RUNS = [[0, 123], [1, 90], [2, 14], [3, 1], [4, 43], [6, 35]];
export const BYE_RUNS = [[1, 102], [2, 11], [4, 44]];
export const LEG_BYE_RUNS = [[1, 747], [2, 45], [3, 1], [4, 91]];
export const RUN_OUT_COMPLETED_RUNS = [[0, 124], [1, 79], [2, 3]];

export const WIDE_STUMPED_CHANCE = 9 / 2518;
export const WIDE_RUN_OUT_CHANCE = 3 / 2518;
export const NO_BALL_RUN_OUT_CHANCE = 5 / 306;

export const WICKET_KINDS = {
    pace: [["caught", 1549], ["bowled", 354], ["lbw", 126], ["caught and bowled", 46], ["hit wicket", 3]],
    spin: [["caught", 769], ["bowled", 150], ["lbw", 100], ["caught and bowled", 45], ["stumped", 55]],
};

export const TOSS_FIELD_CHANCE = 208 / 279;

