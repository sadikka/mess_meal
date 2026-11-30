import { PrismaClient, PlatformRole, MessRole, MemberStatus, PaymentMethod, ApprovalStatus, TransactionType, TransactionDirection, SubscriptionTier } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Smart Mess Management System (Bangladesh)...');

  const passwordHash = await bcrypt.hash('SmartMess@2026', 10);

  // 1. Create Users
  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@smartmess.bd' },
    update: {},
    create: {
      fullName: 'Tanvir Rahman',
      fullNameBn: 'তানভীর রহমান',
      email: 'admin@smartmess.bd',
      phone: '+8801711000001',
      passwordHash,
      platformRole: PlatformRole.SUPER_ADMIN,
      isEmailVerified: true,
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: 'tanvir@satata-mess.bd' },
    update: {},
    create: {
      fullName: 'Md. Tanvir Ahmed',
      fullNameBn: 'মোঃ তানভীর আহমেদ',
      email: 'tanvir@satata-mess.bd',
      phone: '+8801711000002',
      passwordHash,
      platformRole: PlatformRole.USER,
      isEmailVerified: true,
    },
  });

  const mealManagerUser = await prisma.user.upsert({
    where: { email: 'rakib@satata-mess.bd' },
    update: {},
    create: {
      fullName: 'Md. Rakib Hasan',
      fullNameBn: 'মোঃ রাকিব হাসান',
      email: 'rakib@satata-mess.bd',
      phone: '+8801711000003',
      passwordHash,
      platformRole: PlatformRole.USER,
      isEmailVerified: true,
    },
  });

  const memberUsersData = [
    { fullName: 'Md. Elias Ahmed', fullNameBn: 'মোঃ ইলিয়াস আহমেদ', email: 'elias@satata-mess.bd', phone: '+8801711000004' },
    { fullName: 'Sakib Hossain', fullNameBn: 'সাকিব হোসেন', email: 'sakib@satata-mess.bd', phone: '+8801711000005' },
    { fullName: 'Mahmudul Hasan', fullNameBn: 'মাহমুদুল হাসান', email: 'mahmudul@satata-mess.bd', phone: '+8801711000006' },
    { fullName: 'Ariful Islam', fullNameBn: 'আরিফুল ইসলাম', email: 'ariful@satata-mess.bd', phone: '+8801711000007' },
    { fullName: 'Nusrat Jahan', fullNameBn: 'নুসরাত জাহান', email: 'nusrat@satata-mess.bd', phone: '+8801711000008' },
  ];

  const memberUsers = [];
  for (const u of memberUsersData) {
    const created = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash, platformRole: PlatformRole.USER, isEmailVerified: true },
    });
    memberUsers.push(created);
  }

  // 2. Create Default Global Expense Categories
  const defaultCategories = [
    { name: 'Daily Bazar (Vegetables & Fish)', nameBn: 'দৈনিক বাজার (মাছ ও সবজি)', isFoodExpense: true },
    { name: 'Rice, Oil & Groceries', nameBn: 'চাল, তেল ও মুদি', isFoodExpense: true },
    { name: 'Meat & Eggs', nameBn: 'মাংস ও ডিম', isFoodExpense: true },
    { name: 'Gas & Fuel', nameBn: 'গ্যাস ও জ্বালানি', isFoodExpense: false },
    { name: 'Electricity Bill', nameBn: 'বিদ্যুৎ বিল', isFoodExpense: false },
    { name: 'Water & Internet', nameBn: 'পানি ও ইন্টারনেট', isFoodExpense: false },
    { name: 'Cook & Staff Salary', nameBn: 'বুয়া ও স্টাফ বেতন', isFoodExpense: false },
  ];

  const existingCats = await prisma.expenseCategory.findMany({ where: { messId: null } });
  let categories = existingCats;
  if (existingCats.length === 0) {
    categories = await Promise.all(
      defaultCategories.map((c) => prisma.expenseCategory.create({ data: c }))
    );
  }

  // 3. Create Primary Mess: সততা ছাত্রাবাস ও মেস
  const mess1 = await prisma.mess.upsert({
    where: { code: 'SATATA-10' },
    update: {},
    create: {
      name: 'Satata Student Mess',
      nameBn: 'সততা ছাত্রাবাস ও মেস',
      code: 'SATATA-10',
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Mirpur-10',
      address: 'Block-C, Road-4, Mirpur-10, Dhaka-1216',
      messType: 'STUDENT',
      monthlyRentPerSeat: '4500.00',
      subscriptionTier: SubscriptionTier.STANDARD,
      maxMembers: 20,
      createdById: managerUser.id,
      mealSetting: {
        create: {
          breakfastWeight: '0.50',
          lunchWeight: '1.00',
          dinnerWeight: '1.00',
          breakfastDeadline: '07:00',
          lunchDeadline: '10:30',
          dinnerDeadline: '17:00',
          autoMealOn: true,
          allowGuestMeals: true,
          sharedExpenseMode: 'EQUAL',
        },
      },
      invitations: {
        create: {
          code: 'SATATA2026',
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          maxUses: 20,
        },
      },
    },
  });

  // Rooms & Seats for Mess 1
  const room1 = await prisma.room.upsert({
    where: { messId_roomNo: { messId: mess1.id, roomNo: '101' } },
    update: {},
    create: { messId: mess1.id, roomNo: '101', floor: '1st Floor', capacity: 4 },
  });
  const room2 = await prisma.room.upsert({
    where: { messId_roomNo: { messId: mess1.id, roomNo: '102' } },
    update: {},
    create: { messId: mess1.id, roomNo: '102', floor: '1st Floor', capacity: 4 },
  });

  // 4. Create Mess 2 for multi-tenant isolation & Super Admin Directory
  const mess2 = await prisma.mess.upsert({
    where: { code: 'SOBUJ-07' },
    update: {},
    create: {
      name: 'Sobuj Chaya Mess',
      nameBn: 'সবুজ ছায়া মেস',
      code: 'SOBUJ-07',
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Uttara Sector-7',
      address: 'House-14, Road-9, Sector-7, Uttara, Dhaka',
      messType: 'BACHELOR',
      monthlyRentPerSeat: '5500.00',
      subscriptionTier: SubscriptionTier.PREMIUM,
      maxMembers: 30,
      createdById: superAdmin.id,
      mealSetting: {
        create: {
          breakfastWeight: '0.50',
          lunchWeight: '1.00',
          dinnerWeight: '1.00',
        },
      },
    },
  });

  // 5. Add Members to Mess 1
  const mgrMember = await prisma.messMember.upsert({
    where: { messId_userId: { messId: mess1.id, userId: managerUser.id } },
    update: {},
    create: {
      messId: mess1.id,
      userId: managerUser.id,
      role: MessRole.MESS_MANAGER,
      status: MemberStatus.ACTIVE,
      joinedAt: new Date(),
    },
  });

  const mealMgrMember = await prisma.messMember.upsert({
    where: { messId_userId: { messId: mess1.id, userId: mealManagerUser.id } },
    update: {},
    create: {
      messId: mess1.id,
      userId: mealManagerUser.id,
      role: MessRole.MEAL_MANAGER,
      status: MemberStatus.ACTIVE,
      joinedAt: new Date(),
    },
  });

  const allMessMembers = [mgrMember, mealMgrMember];
  for (const u of memberUsers) {
    const mm = await prisma.messMember.upsert({
      where: { messId_userId: { messId: mess1.id, userId: u.id } },
      update: {},
      create: {
        messId: mess1.id,
        userId: u.id,
        role: MessRole.MESS_MEMBER,
        status: MemberStatus.ACTIVE,
        joinedAt: new Date(),
      },
    });
    allMessMembers.push(mm);
  }

  // 6. Seed current month Meals, Bazar Expenses & Deposits for Mess 1
  const now = new Date();
  const billingMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const todayDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const yesterdayDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - 1)));

  for (const mm of allMessMembers) {
    await prisma.meal.upsert({
      where: { messId_memberId_date: { messId: mess1.id, memberId: mm.id, date: todayDate } },
      update: {},
      create: {
        messId: mess1.id,
        memberId: mm.id,
        date: todayDate,
        breakfast: true,
        lunch: true,
        dinner: true,
        totalUnits: '2.50',
      },
    });

    await prisma.meal.upsert({
      where: { messId_memberId_date: { messId: mess1.id, memberId: mm.id, date: yesterdayDate } },
      update: {},
      create: {
        messId: mess1.id,
        memberId: mm.id,
        date: yesterdayDate,
        breakfast: true,
        lunch: true,
        dinner: true,
        totalUnits: '2.50',
      },
    });
  }

  const existingExpenses = await prisma.marketExpense.count({ where: { messId: mess1.id } });
  if (existingExpenses === 0 && categories.length > 0) {
    const foodCat = categories[0];
    const utilityCat = categories[3];

    const exp1 = await prisma.marketExpense.create({
      data: {
        messId: mess1.id,
        buyerId: mealMgrMember.id,
        categoryId: foodCat.id,
        title: 'মিরপুর-১০ কাঁচাবাজার (মাছ, সবজি ও মুরগি)',
        totalAmount: '4250.00',
        expenseDate: todayDate,
        billingMonth,
        isFoodExpense: true,
        items: {
          create: [
            { itemName: 'রুই মাছ (Rui Fish)', quantity: '3.000', unit: 'kg', unitPrice: '380.00', totalPrice: '1140.00' },
            { itemName: 'ব্রয়লার মুরগি (Chicken)', quantity: '4.000', unit: 'kg', unitPrice: '210.00', totalPrice: '840.00' },
            { itemName: 'চাল (Miniket Rice)', quantity: '25.000', unit: 'kg', unitPrice: '72.00', totalPrice: '1800.00' },
            { itemName: 'সবজি ও পেঁয়াজ', quantity: '1.000', unit: 'lot', unitPrice: '470.00', totalPrice: '470.00' },
          ],
        },
      },
    });

    await prisma.financialTransaction.create({
      data: {
        messId: mess1.id,
        type: TransactionType.MEAL_EXPENSE,
        direction: TransactionDirection.DEBIT,
        amount: '4250.00',
        billingMonth,
        referenceType: 'MARKET_EXPENSE',
        referenceId: exp1.id,
        description: exp1.title,
        createdById: managerUser.id,
      },
    });

    const exp2 = await prisma.marketExpense.create({
      data: {
        messId: mess1.id,
        buyerId: mgrMember.id,
        categoryId: utilityCat.id,
        title: 'গ্যাস সিলিন্ডার ও বিদ্যুৎ বিল',
        totalAmount: '2800.00',
        expenseDate: todayDate,
        billingMonth,
        isFoodExpense: false,
      },
    });

    await prisma.financialTransaction.create({
      data: {
        messId: mess1.id,
        type: TransactionType.SHARED_EXPENSE,
        direction: TransactionDirection.DEBIT,
        amount: '2800.00',
        billingMonth,
        referenceType: 'MARKET_EXPENSE',
        referenceId: exp2.id,
        description: exp2.title,
        createdById: managerUser.id,
      },
    });
  }

  const existingDeposits = await prisma.deposit.count({ where: { messId: mess1.id } });
  if (existingDeposits === 0) {
    for (const mm of allMessMembers) {
      const dep = await prisma.deposit.create({
        data: {
          messId: mess1.id,
          memberId: mm.id,
          amount: '3500.00',
          depositDate: todayDate,
          billingMonth,
          paymentMethod: PaymentMethod.BKASH,
          transactionRef: `BKS${Math.floor(100000 + Math.random() * 900000)}`,
          status: ApprovalStatus.VERIFIED,
          verifiedById: managerUser.id,
          verifiedAt: new Date(),
        },
      });
      await prisma.financialTransaction.create({
        data: {
          messId: mess1.id,
          memberId: mm.id,
          type: TransactionType.DEPOSIT,
          direction: TransactionDirection.CREDIT,
          amount: '3500.00',
          billingMonth,
          referenceType: 'DEPOSIT',
          referenceId: dep.id,
          description: `Verified bKash Deposit (${dep.transactionRef})`,
          createdById: managerUser.id,
        },
      });
    }
  }

  // Subscription for Mess 1 & Mess 2
  const existingSub = await prisma.messSubscription.count({ where: { messId: mess1.id } });
  if (existingSub === 0) {
    await prisma.messSubscription.create({
      data: {
        messId: mess1.id,
        tier: SubscriptionTier.STANDARD,
        amountBdt: '499.00',
        status: 'ACTIVE',
        startsAt: todayDate,
        endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        paymentMethod: PaymentMethod.BKASH,
        transactionRef: 'SUB-992811',
      },
    });
    await prisma.messSubscription.create({
      data: {
        messId: mess2.id,
        tier: SubscriptionTier.PREMIUM,
        amountBdt: '999.00',
        status: 'ACTIVE',
        startsAt: todayDate,
        endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        paymentMethod: PaymentMethod.NAGAD,
        transactionRef: 'SUB-881234',
      },
    });
  }

  console.log('Seed completed successfully! Rooms:', room1.roomNo, room2.roomNo);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
