// Bilingual copy is kept separate from the match state so switching languages
// never changes a draw, a chamber or an opponent's response.
export function script(t){
  const names=[t('夜鸦','Raven'),t('猫头鹰','Owl'),t('牛掌柜','Bison'),t('狐狸','Fox'),t('旁白','Narrator')];
  const clue=t('枪前 · 免费','Before · Free'), before=t('开枪前','Before');
  const either=t('枪前或枪后','Either'), after=t('空响后','After');
  const skills={
    peek:[t('探查','Peek'),clue,t('偷看当前格是否有弹。每枪限一张线索牌。','Check this slot. One clue per shot.'),t('看当前格','See slot')],
    lens:[t('远望','Scope'),clue,t('偷看下一格是否有弹。每枪限一张线索牌。','Check the next slot. One clue per shot.'),t('看下一格','See next')],
    pair:[t('双烛','Twins'),clue,t('当前格和下一格里有实弹吗？只显示有或无。','Check if either of the first two unused slots is live.'),t('查这两格','Check two')],
    parity:[t('单双','Parity'),clue,t('判断实弹在单数枪还是双数枪。从本局第一枪算起。','Is the live shot odd or even? Count from shot 1.'),t('查枪次单双','Odd or even')],
    tail:[t('蛇尾','Tail'),clue,t('偷看本局最后一格是否有弹。','Check if the bullet is in the last slot.'),t('看末格','See last')],
    map:[t('探路','Scout'),clue,t('查余格的前半段是否有弹。奇数时含中间格。','Check the first half of unused slots. Count the middle.'),t('查前半段','First half')],
    bell:[t('鸣钟','Bell'),clue,t('向全桌公开当前格是否有弹。','Show everyone whether this slot is live.'),t('公开当前格','Show slot')],

    shift:[t('移位','Swap'),before,t('交换当前格和下一格。已知有弹时可避开。','Swap this slot and the next. Dodge a known hit.'),t('交换两格','Swap two')],
    spin:[t('重排','Spin'),before,t('打乱剩余格。用过的空格不会回来。','Shuffle only the unused slots. The bullet stays in play.'),t('打乱余格','Mix slots')],
    flip:[t('倒转','Flip'),before,t('颠倒剩余格的顺序，最后一格变成当前格。','Reverse all unused slots. The last goes first.'),t('倒转余格','Reverse')],
    push:[t('进站','Push'),before,t('把末格移到最前，其余格依次后移。','Move the last slot to the front. Shift the rest back.'),t('末格提前','Last to front')],
    pull:[t('套索','Lasso'),before,t('把当前格移到最后，下一格变成当前格。','Move this slot to the end. The next slot comes up.'),t('当前格放末尾','First to end')],
    hop:[t('跳格','Hop'),before,t('交换剩余的第一格和第三格。至少要剩三格。','Swap the first and third unused slots. Needs 3 slots.'),t('交换一三格','Swap 1 & 3')],
    cut:[t('切分','Cut'),before,t('把余格的前半段移到末尾。奇数时含中间格。','Move the first half of unused slots to the end. Round up.'),t('前半移到末尾','Move half')],
    veil:[t('烟幕','Veil'),before,t('只打乱当前格和下一格，各有一半机会排在前面。','Shuffle just this slot and the next. Either can go first.'),t('打乱两格','Mix two')],

    steal:[t('偷牌','Steal'),either,t('消耗这张牌，从一名对手手里随机偷一张。','Spend this to take one random card from a rival.'),t('偷一张牌','Take one')],
    draw:[t('进账','Draw'),either,t('从牌堆抽两张新牌，加入手牌。','Draw two cards from the deck.'),t('抽两张牌','Draw two')],
    raid:[t('劫掠','Raid'),either,t('选一名对手，令其随机弃一张手牌。','Force a rival to discard one random card.'),t('让对手弃一张','Rival loses 1')],
    barter:[t('易手','Barter'),either,t('选一名对手，用你剩下的所有牌换对方整手牌。','Swap your remaining hand with a rival’s entire hand.'),t('交换手牌','Swap hands')],
    dig:[t('挖宝','Dig'),either,t('取走弃牌堆最上面的一张牌，加入手牌。','Take the top card from the discard pile.'),t('取回弃牌','Get discard')],
    redraw:[t('换手','Redraw'),either,t('弃掉剩余手牌，抽回同样数量的新牌。','Discard your remaining hand. Draw that many cards.'),t('全换新牌','New hand')],
    dice:[t('投骰','Dice'),either,t('随机抽一张线索牌，加入手牌。','Draw one random clue card.'),t('抽线索牌','Draw a clue')],

    lock:[t('封口','Seal'),after,t('下一位开枪前不能出牌，包括所有线索牌。','The next player cannot use any skill before firing.'),t('禁用枪前牌','Block skills')],
    seat:[t('换座','Trade'),after,t('和一名对手交换下一轮的座次。最后一轮不可用。','Trade seats with a rival for the next round only.'),t('换下轮座次','Trade seats')],
    ward:[t('护盾','Ward'),after,t('在你下次接枪前，免疫对手的敌对技能。','Block hostile skills until your next turn.'),t('防敌对技能','Block attacks')],
    reverse:[t('逆序','Rewind'),after,t('把下一轮的出手顺序完全反过来。','Reverse the turn order for the next round.'),t('反转下轮顺序','Reverse order')],
    last:[t('殿后','Last'),after,t('把自己排到下一轮的最后一位。','Move yourself to the end of the next round.'),t('下轮最后','Go last')],
    first:[t('点将','First'),after,t('选一名对手，让其在下一轮第一个接枪。','Choose a rival to go first next round.'),t('指定下轮先手','Pick first')],
    trap:[t('设伏','Trap'),after,t('下一位若打出空响，这次不能使用枪后牌。','The next player cannot play after an empty click.'),t('禁用枪后牌','Block after')],
    wheel:[t('传牌','Wheel'),after,t('全桌同时把自己的整手牌传给顺时针下一位。','Everyone passes their hand one seat clockwise.'),t('顺时针传牌','Pass hands')]
  };
  // Indices match the source audio banks. Raven has text-only inner monologues.
  const lines=[
    [
      t('乌鸦嘴？今晚我闭嘴。','Bad omen? I prefer to listen.'),t('别眨眼。','Don’t blink.'),t('帽子还在。好兆头。','Still got my hat.'),t('这次，算我嘴硬。','Too proud, I reckon.'),t('最后一把椅子，归我。','Last seat’s mine.'),t('屏住呼吸。','Hold still.'),t('差一点。','That was close.'),
      t("今晚，羽毛都得竖着。","Every feather’s on edge."),
      t("让我听听。","Let me listen."),
      t("再撑一轮。","One more round."),
      t("这口气，先留着。","Hold that breath."),
      t("还没到我。","Not my time."),
      t("帽檐都没碰着。","Missed my hat."),
      t("灯怎么暗了……","Who dimmed the lights?"),
      t("天亮了，我还在。","Dawn. I’m still here."),
      t("桌上少了点什么。","Something missing?"),
      t("换个顺序。","A little shuffle."),
      t("就剩咱俩了。","Down to us."),
      t("别抖。","Steady now.")
    ],
    [
      t("嘘，我听得见齿轮。","Hush. I hear the gears."),t("容我摘下眼镜。","My monocle, please."),t("和我算的一样。","Precisely as predicted."),t("少算了一格……","Off by one…"),t("我说过，我算得准。","I told you. I never miss."),t("安静，听。","Quiet. Listen."),t("果然是空的。","Empty, of course."),
      t("你在数，对吧？","Counting, are we?"),
      t("先让我听听。","Let me listen."),
      t("别碰桌子。","Keep the table still."),
      t("风停了。","The wind just died."),
      t("记下这一格。","Mark that one."),
      t("还好，没算错。","My figures hold."),
      t("原来如此……","Ah. Now I see."),
      t("这就算清了。","That settles it."),
      t("借来研究一下。","For my research."),
      t("再算一遍吧。","Count again."),
      t("只剩你和我了。","Just you and me."),
      t("这下难算了。","Tricky odds.")
    ],
    [
      t("规矩写在账本上。","House rules, in ink."),t("这杯先替我留着。","Keep my drink cold."),t("哈哈！再来一杯！","Ha! Another round!"),t("账，明天再收。","Put it on my tab."),t("今晚这桌，我请。","Drinks are on me tonight."),t("来吧，老伙计。","Come on, old friend."),t("酒还没凉呢。","Still got time for one more."),
      t("谁又欠了酒钱？","Who owes me a drink?"),
      t("杯子都拿稳。","Hold on to your mugs."),
      t("别洒了我的酒。","Don’t spill my ale."),
      t("先喘口气。","One deep breath."),
      t("这杯我自己喝。","This one's mine."),
      t("还得开门做生意。","Still open for business."),
      t("打烊了……","Closing time."),
      t("今晚免单！","Drinks are free!"),
      t("算你还账了。","That pays your tab."),
      t("换个规矩。","New house rules."),
      t("最后一桌了。","Last call for two."),
      t("这笔账，有点悬。","I don't like this tab.")
    ],
    [
      t("我可没藏牌。真的。","Cards up my sleeve? Me?"),t("尾巴，别抖。","Easy there, tail."),t("运气也认朋友。","Luck knows a friend."),t("庄家也会输啊。","Even I lose sometimes."),t("嘿，运气站我这边。","Hey, luck's on my side."),t("稳住，稳住。","Steady. Steady."),t("差点儿露馅了。","That was a close one."),
      t("盯着我干嘛？","Why stare at me?"),
      t("袖子里是空的。","Empty sleeves. See?"),
      t("笑一个，伙计。","Smile, pal."),
      t("别看我的手。","Eyes off my hands."),
      t("嘿，吓着谁了？","Ha! Made you jump."),
      t("我就知道。","I knew it."),
      t("这回，玩砸了。","I blew it."),
      t("下回还赌吗？","Care for a rematch?"),
      t("这张归我了。","I'll take that."),
      t("你还跟得上吗？","Still with me?"),
      t("终于清静了。","Quiet at last."),
      t("糟了，手心冒汗。","My paws are sweating.")
    ]
  ];
  return {names,skills,lines};
}
