#!/usr/bin/env python3
import frappe
frappe.connect('frutossecos.erp')

# Check if Administrator exists
try:
    user = frappe.get_doc('User', 'Administrator')
    print(f"Administrator already exists: {user.name}")
    # Update password
    user.new_password = 'admin'
    user.save(ignore_permissions=True)
    frappe.db.commit()
    print("Password updated to 'admin'")
except frappe.DoesNotExistError:
    # Create Administrator user
    user = frappe.get_doc({
        'doctype': 'User',
        'email': 'administrator@frutossecos.com',
        'first_name': 'Administrator',
        'enabled': 1,
        'user_type': 'System User',
        'new_password': 'admin'
    })
    user.insert(ignore_permissions=True)
    # Add System Manager role
    user.add_roles('System Manager')
    frappe.db.commit()
    print(f"Administrator created: {user.name}")

frappe.destroy()
