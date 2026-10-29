# Administrator guide

Administrators review students' academic risk, control the simulated academic day for each course, manage the documents the Academic Chatbot shares with all users, and review saved lectures. Administrators also use the common study tools. Each task below lists its goal, the steps with the on-screen labels in **bold**, and the expected result.

Advisor role (reserved): the system recognizes an Advisor account type, but this release provides no advisor-specific pages; advisor dashboards are planned future work.

## Sign in and find your way around

Goal: open the administrator workspace.

1. Open EduFusion and select **Sign in**.
2. In **Student ID or username**, enter the username your institution assigned to you. In **PIN or password**, enter your password. If your Google account is linked, you can select **Continue with Google** instead.
3. Select **Sign in**.

Expected result: the sidebar shows **Overview** (**Dashboard**), **Academic insights** (**At-Risk Students**, **Academic Clock** and **Academic Chatbot**) and **Learning tools** (**EduPredict**, **Oral Exam**, **Quiz Generator** and **LectureScribe**).

To change your password, select your name at the bottom of the sidebar, then fill in **Current password**, **New password** and **Confirm new password** and select **Save**. Administrator passwords must be at least 12 characters long (very long passwords are rejected).

## Review at-risk students

Goal: find the students who may need support.

1. Select **At-Risk Students**.
2. Choose a **Risk level**: **High risk**, **Medium risk** or **Low risk**.
3. Optionally choose a **Course**, or type an ID in **Search student ID**.
4. Read the list under **Latest Results**. Select **Refresh** to reload it.
5. To recompute the predictions of all students in the demonstration data, select **Run Demo Batch**.

Expected result: the list shows the matching students with their predictions for the current academic day. If no student matches, the page shows **No matching students**. Keep student information private and use it only for academic support.

## Look up one student's prediction

Goal: see the risk outlook of a single student.

1. Select **EduPredict** in the sidebar.
2. Enter the **Student ID**. Optionally enter the **Course module** and **Presentation** to narrow the search.
3. Select **Search**.

Expected result: the page shows **Risk Level**, **Probability**, **At Risk**, **Day**, **Recommended Action** and **Reasons** for that student.

## Change the academic day

Goal: move the simulated academic calendar forward or set it to a specific day.

1. Open **Academic Clock** and check the current day for each course in **Clock Snapshot**.
2. Click **Advance 1 day** or **Advance 10 days**, or type a day in **Set academic day** and click **Set all clocks**. This changes every course clock.
3. Wait for the confirmation message. If a warning says predictions could not refresh, the day change was still saved. Leave the day as it is and click **Update Predictions** later.

Expected result: the confirmation reports how many clocks changed and how many predictions were recomputed, and **Clock Snapshot** shows the new day. **Update Predictions** refreshes the predictions without changing the day.

## Manage shared chatbot documents

Goal: publish university documents that the Academic Chatbot can use in every general conversation.

1. Under **Academic insights**, select **Academic Chatbot**. The **Shared Knowledge Base** page opens.
2. Select **Upload shared document** and choose a TXT, MD, JSON or text PDF file of up to 2 MiB.
3. Review the document with **View text**.
4. Use **Rename** and **Save title** to change its title, **Replace file** to upload a new version, **Download original** to get the file back, or **Delete** to remove it.

Expected result: published documents are available to general Academic Chatbot conversations for all signed-in users. Students' private documents stay separate. Keep personal student information out of shared documents.

## Review saved lectures

Goal: see which lectures students have transcribed and saved.

1. Select **LectureScribe**.
2. In **All lecture transcriptions**, search by title, link or student, and filter by status.
3. In **Every student save**, search by student name or ID, lecture title or URL, and select **Open** to view a saved lecture.
4. In the saved lecture library, choose **All lectures** to view lecture summaries and transcripts across all accounts, or **My study library** for your own.

Expected result: you see who saved which lecture, in which language and when.

## Advisor accounts

An advisor can sign in and use the common study tools (**Oral Exam**, **Quiz Generator** and **LectureScribe**). Administrator pages, clock changes and shared document changes reject advisor accounts. The EduPredict information page mentions advisor dashboards; these are planned future work.

## Troubleshooting

| Message or problem | Meaning | What to do |
| --- | --- | --- |
| **That ID or PIN is not correct.** | The username or password does not match. | Check both and try again. |
| **Use at least 12 characters.** | The new password is too short. | Choose a longer password. |
| A warning after a clock change says predictions could not refresh. | The new day was saved, but predictions were not recomputed. | Leave the day as it is and click **Update Predictions** later. |
| **No course clocks available** | No course clock was found. | Refresh the page before changing the academic day. |
| **Failed to run predictions** | The predictions could not be recomputed. | Try again later. |
| **Shared knowledge could not be loaded.** | The shared document list is unavailable. | Reload the page; if it persists, contact the technical team. |
| **You do not have access to that page.** | The account is not an administrator account. | Sign in with an administrator account. |

Sources: [route boundaries](../../frontend/src/App.jsx), [sidebar](../../frontend/src/components/layout/Sidebar.jsx), [administrator pages](../../frontend/src/pages/AdminPages.jsx), [student lookup page](../../frontend/src/pages/Placeholders.jsx), [shared knowledge panel](../../frontend/src/components/SharedKnowledge.jsx), [saved lectures table](../../frontend/src/components/lectures/AdminLectureSaves.jsx), [administrator routes](../../backend/src/routes/admin.js), [chatbot routes](../../backend/src/routes/chatbot.js), [account routes](../../backend/src/routes/auth.js).

[Documentation index](../README.md)
